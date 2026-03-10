import { Router } from "express";
import { eq, and, desc, asc } from "drizzle-orm";
import { nanoid } from "nanoid";
import { spawn } from "child_process";
import {
  chatConversations,
  chatMessages,
  sites,
  type Db,
} from "@sem-agency/db";
import { executeChatTool } from "../services/chatTools.js";
import { buildChatSystemPrompt } from "../services/chatSystemPrompt.js";
import { buildSiteDataContext } from "../services/chatContext.js";
import type { ChatStreamEvent } from "@sem-agency/shared";

const router: Router = Router({ mergeParams: true });

const MAX_HISTORY_MESSAGES = 30;

// List conversations for a site
router.get("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const result = db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.siteId, siteId))
    .orderBy(desc(chatConversations.updatedAt))
    .all();
  res.json({ data: result, total: result.length });
});

// Create a new conversation
router.post("/", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const id = nanoid();
  db.insert(chatConversations)
    .values({ id, siteId, title: "New Conversation" })
    .run();
  const conversation = db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, id))
    .get();
  res.status(201).json({ data: conversation });
});

// Get messages for a conversation
router.get("/:conversationId/messages", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { conversationId } = req.params;

  const conversation = db
    .select()
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.id, conversationId),
        eq(chatConversations.siteId, siteId)
      )
    )
    .get();
  if (!conversation) {
    return res.status(404).json({ error: "not_found", message: "Conversation not found" });
  }

  const messages = db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(asc(chatMessages.createdAt))
    .all();

  const parsed = messages.map((m) => ({
    ...m,
    toolCalls: m.toolCalls ? JSON.parse(m.toolCalls) : null,
  }));

  res.json({ data: parsed, total: parsed.length });
});

// Delete a conversation
router.delete("/:conversationId", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { conversationId } = req.params;

  db.delete(chatConversations)
    .where(
      and(
        eq(chatConversations.id, conversationId),
        eq(chatConversations.siteId, siteId)
      )
    )
    .run();

  res.json({ success: true });
});

// Update conversation title
router.patch("/:conversationId", (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { conversationId } = req.params;
  const { title } = req.body;

  if (title !== undefined) {
    db.update(chatConversations)
      .set({ title, updatedAt: new Date().toISOString() })
      .where(
        and(
          eq(chatConversations.id, conversationId),
          eq(chatConversations.siteId, siteId)
        )
      )
      .run();
  }

  const conversation = db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId))
    .get();
  res.json({ data: conversation });
});

// Stream a chat message via claude CLI (SSE)
router.post("/:conversationId/stream", async (req, res) => {
  const db: Db = (req as any).db;
  const siteId = (req.params as any).siteId;
  const { conversationId } = req.params;
  const { message } = req.body;

  if (!message || typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "validation", message: "message is required" });
  }

  // Validate conversation
  const conversation = db
    .select()
    .from(chatConversations)
    .where(
      and(
        eq(chatConversations.id, conversationId),
        eq(chatConversations.siteId, siteId)
      )
    )
    .get();
  if (!conversation) {
    return res.status(404).json({ error: "not_found", message: "Conversation not found" });
  }

  // Load site
  const site = db.select().from(sites).where(eq(sites.id, siteId)).get();
  if (!site) {
    return res.status(404).json({ error: "not_found", message: "Site not found" });
  }

  // Insert user message
  const userMsgId = nanoid();
  db.insert(chatMessages)
    .values({
      id: userMsgId,
      conversationId,
      siteId,
      role: "user",
      content: message.trim(),
    })
    .run();

  // Auto-title on first message
  if (conversation.title === "New Conversation") {
    const title = message.trim().replace(/\n/g, " ").substring(0, 60);
    db.update(chatConversations)
      .set({ title, updatedAt: new Date().toISOString() })
      .where(eq(chatConversations.id, conversationId))
      .run();
  }

  // Load conversation history
  const history = db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.conversationId, conversationId))
    .orderBy(asc(chatMessages.createdAt))
    .all();

  const recentHistory = history.slice(-MAX_HISTORY_MESSAGES);

  // Build the full prompt for claude CLI
  const systemPrompt = buildChatSystemPrompt(db, site);
  const siteData = buildSiteDataContext(db, siteId);

  let fullPrompt = systemPrompt + "\n\n" + siteData + "\n\n";
  fullPrompt += "## Conversation History\n\n";

  for (const msg of recentHistory) {
    if (msg.role === "user") {
      fullPrompt += `**User:** ${msg.content}\n\n`;
    } else {
      fullPrompt += `**Assistant:** ${msg.content}\n\n`;
    }
  }

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const sendEvent = (event: ChatStreamEvent) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  try {
    const output = await runClaudeStreaming(fullPrompt, "claude-sonnet-4-6", 300000, sendEvent);

    // Save assistant message
    const assistantMsgId = nanoid();
    db.insert(chatMessages)
      .values({
        id: assistantMsgId,
        conversationId,
        siteId,
        role: "assistant",
        content: output,
      })
      .run();

    // Update conversation timestamp
    db.update(chatConversations)
      .set({ updatedAt: new Date().toISOString() })
      .where(eq(chatConversations.id, conversationId))
      .run();

    sendEvent({
      type: "message_done",
      messageId: assistantMsgId,
      inputTokens: 0,
      outputTokens: 0,
    });

    res.end();
  } catch (err: any) {
    console.error("[chat] Stream error:", err);
    sendEvent({ type: "error", message: err.message || "An error occurred" });
    res.end();
  }
});

/**
 * Run claude CLI with streaming — sends text_delta events as stdout chunks arrive.
 */
function runClaudeStreaming(
  prompt: string,
  model: string,
  timeoutMs: number,
  sendEvent: (event: ChatStreamEvent) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    // Remove Claude Code env vars to allow spawning from within a Claude Code session
    const env = { ...process.env };
    delete env.CLAUDECODE;
    delete env.CLAUDE_CODE_ENTRYPOINT;

    const proc = spawn("claude", ["-p", prompt, "--model", model, "--output-format", "text"], {
      stdio: ["pipe", "pipe", "pipe"],
      timeout: timeoutMs,
      env,
    });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => {
      const chunk = data.toString();
      stdout += chunk;
      sendEvent({ type: "text_delta", delta: chunk });
    });

    proc.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    proc.on("close", (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(`claude exited with code ${code}: ${stderr.substring(0, 500)}`));
      }
    });

    proc.on("error", (err) => {
      reject(err);
    });
  });
}

export { router as chatRouter };
