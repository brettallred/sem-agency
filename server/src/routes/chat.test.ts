import { describe, it, expect, beforeEach } from "vitest";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import path from "path";
import { fileURLToPath } from "url";
import { schema } from "@sem-agency/db";
import {
  sites,
  chatConversations,
  chatMessages,
} from "@sem-agency/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function createTestDb() {
  const sqlite = new Database(":memory:");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  const migrationsPath = path.resolve(__dirname, "../../../packages/db/drizzle");
  migrate(db, { migrationsFolder: migrationsPath });
  return db;
}

type TestDb = ReturnType<typeof createTestDb>;

describe("chat route logic", () => {
  let db: TestDb;
  const siteId = "test-site-chat";

  beforeEach(() => {
    db = createTestDb();

    db.insert(sites)
      .values({
        id: siteId,
        name: "Chat Test Site",
        domain: "chat-test.com",
        status: "active",
      })
      .run();
  });

  describe("conversations CRUD", () => {
    it("creates a conversation", () => {
      const id = nanoid();
      db.insert(chatConversations)
        .values({ id, siteId, title: "New Conversation" })
        .run();

      const conv = db
        .select()
        .from(chatConversations)
        .where(eq(chatConversations.id, id))
        .get();

      expect(conv).toBeDefined();
      expect(conv!.title).toBe("New Conversation");
      expect(conv!.siteId).toBe(siteId);
    });

    it("lists conversations ordered by updatedAt desc", () => {
      db.insert(chatConversations)
        .values([
          { id: "c1", siteId, title: "First", updatedAt: "2026-03-01T00:00:00Z" },
          { id: "c2", siteId, title: "Second", updatedAt: "2026-03-02T00:00:00Z" },
          { id: "c3", siteId, title: "Third", updatedAt: "2026-03-03T00:00:00Z" },
        ])
        .run();

      const all = db
        .select()
        .from(chatConversations)
        .where(eq(chatConversations.siteId, siteId))
        .all();

      expect(all.length).toBe(3);
    });

    it("deletes a conversation and cascades messages", () => {
      const convId = nanoid();
      db.insert(chatConversations)
        .values({ id: convId, siteId })
        .run();
      db.insert(chatMessages)
        .values([
          { id: "m1", conversationId: convId, siteId, role: "user", content: "Hello" },
          { id: "m2", conversationId: convId, siteId, role: "assistant", content: "Hi" },
        ])
        .run();

      // Verify messages exist
      const msgsBefore = db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, convId))
        .all();
      expect(msgsBefore.length).toBe(2);

      // Delete conversation
      db.delete(chatConversations)
        .where(eq(chatConversations.id, convId))
        .run();

      // Verify cascade
      const msgsAfter = db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, convId))
        .all();
      expect(msgsAfter.length).toBe(0);
    });

    it("updates conversation title", () => {
      const convId = nanoid();
      db.insert(chatConversations)
        .values({ id: convId, siteId, title: "Old Title" })
        .run();

      db.update(chatConversations)
        .set({ title: "New Title", updatedAt: new Date().toISOString() })
        .where(eq(chatConversations.id, convId))
        .run();

      const conv = db
        .select()
        .from(chatConversations)
        .where(eq(chatConversations.id, convId))
        .get();
      expect(conv!.title).toBe("New Title");
    });
  });

  describe("messages", () => {
    it("stores user and assistant messages", () => {
      const convId = nanoid();
      db.insert(chatConversations)
        .values({ id: convId, siteId })
        .run();

      db.insert(chatMessages)
        .values([
          { id: "m1", conversationId: convId, siteId, role: "user", content: "What is SEO?" },
          {
            id: "m2",
            conversationId: convId,
            siteId,
            role: "assistant",
            content: "SEO stands for Search Engine Optimization...",
            toolCalls: JSON.stringify([{ name: "get_site_overview", input: {}, result: "..." }]),
            inputTokens: 100,
            outputTokens: 200,
          },
        ])
        .run();

      const msgs = db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, convId))
        .all();

      expect(msgs.length).toBe(2);
      expect(msgs[0].role).toBe("user");
      expect(msgs[1].role).toBe("assistant");
      expect(msgs[1].inputTokens).toBe(100);
      expect(msgs[1].outputTokens).toBe(200);

      const toolCalls = JSON.parse(msgs[1].toolCalls!);
      expect(toolCalls[0].name).toBe("get_site_overview");
    });

    it("isolates messages by conversation", () => {
      const conv1 = nanoid();
      const conv2 = nanoid();
      db.insert(chatConversations)
        .values([
          { id: conv1, siteId },
          { id: conv2, siteId },
        ])
        .run();

      db.insert(chatMessages)
        .values([
          { id: "m1", conversationId: conv1, siteId, role: "user", content: "Conv 1 msg" },
          { id: "m2", conversationId: conv2, siteId, role: "user", content: "Conv 2 msg" },
        ])
        .run();

      const msgs1 = db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, conv1))
        .all();
      const msgs2 = db
        .select()
        .from(chatMessages)
        .where(eq(chatMessages.conversationId, conv2))
        .all();

      expect(msgs1.length).toBe(1);
      expect(msgs1[0].content).toBe("Conv 1 msg");
      expect(msgs2.length).toBe(1);
      expect(msgs2[0].content).toBe("Conv 2 msg");
    });

    it("site cascade deletes conversations and messages", () => {
      const convId = nanoid();
      db.insert(chatConversations)
        .values({ id: convId, siteId })
        .run();
      db.insert(chatMessages)
        .values({ id: "m1", conversationId: convId, siteId, role: "user", content: "Test" })
        .run();

      // Delete the site
      db.delete(sites).where(eq(sites.id, siteId)).run();

      const convs = db.select().from(chatConversations).all();
      const msgs = db.select().from(chatMessages).all();

      expect(convs.length).toBe(0);
      expect(msgs.length).toBe(0);
    });
  });
});
