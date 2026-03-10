import { useState, useRef, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  MessageSquare,
  Plus,
  Trash2,
  Send,
  Loader2,
  Square,
  Wrench,
  Check,
  ChevronRight,
  X,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { chatApi, streamMessage } from "../api/chat";
import type {
  ChatConversation,
  ChatMessage,
  ChatStreamEvent,
  ChatToolCall,
} from "@sem-agency/shared";

interface ToolActivity {
  name: string;
  status: "running" | "done";
  result?: string;
}

export function Chat() {
  const { siteId } = useParams<{ siteId: string }>();
  const queryClient = useQueryClient();

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [toolActivities, setToolActivities] = useState<ToolActivity[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Queries
  const { data: conversationsData } = useQuery({
    queryKey: ["chat-conversations", siteId],
    queryFn: () => chatApi.listConversations(siteId!),
  });
  const conversations = conversationsData?.data ?? [];

  const { data: messagesData } = useQuery({
    queryKey: ["chat-messages", siteId, activeConversationId],
    queryFn: () => chatApi.getMessages(siteId!, activeConversationId!),
    enabled: !!activeConversationId,
  });
  const messages = messagesData?.data ?? [];

  // Mutations
  const createConversation = useMutation({
    mutationFn: () => chatApi.createConversation(siteId!),
    onSuccess: (data) => {
      setActiveConversationId(data.data.id);
      queryClient.invalidateQueries({ queryKey: ["chat-conversations", siteId] });
    },
  });

  const deleteConversation = useMutation({
    mutationFn: (id: string) => chatApi.deleteConversation(siteId!, id),
    onSuccess: (_, id) => {
      if (activeConversationId === id) setActiveConversationId(null);
      queryClient.invalidateQueries({ queryKey: ["chat-conversations", siteId] });
    },
  });

  // Auto-scroll on new content
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText, toolActivities]);

  // Focus textarea when conversation changes
  useEffect(() => {
    textareaRef.current?.focus();
  }, [activeConversationId]);

  // Auto-resize textarea
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInputValue(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 200) + "px";
    },
    []
  );

  const handleSend = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || isStreaming) return;

    setError(null);
    let convId = activeConversationId;

    // Create conversation if needed
    if (!convId) {
      try {
        const result = await chatApi.createConversation(siteId!);
        convId = result.data.id;
        setActiveConversationId(convId);
        queryClient.invalidateQueries({ queryKey: ["chat-conversations", siteId] });
      } catch (err: any) {
        setError(err.message);
        return;
      }
    }

    setInputValue("");
    setIsStreaming(true);
    setStreamingText("");
    setToolActivities([]);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    // Optimistically add user message
    queryClient.setQueryData(
      ["chat-messages", siteId, convId],
      (old: any) => {
        const optimisticMsg: ChatMessage = {
          id: "optimistic-" + Date.now(),
          conversationId: convId!,
          siteId: siteId!,
          role: "user",
          content: text,
          toolCalls: null,
          inputTokens: null,
          outputTokens: null,
          createdAt: new Date().toISOString(),
        };
        return {
          data: [...(old?.data ?? []), optimisticMsg],
          total: (old?.total ?? 0) + 1,
        };
      }
    );

    const controller = streamMessage(
      siteId!,
      convId,
      text,
      (event: ChatStreamEvent) => {
        switch (event.type) {
          case "text_delta":
            setStreamingText((prev) => prev + event.delta);
            break;
          case "tool_start":
            setToolActivities((prev) => [
              ...prev,
              { name: event.toolName, status: "running" },
            ]);
            break;
          case "tool_result":
            setToolActivities((prev) =>
              prev.map((t) =>
                t.name === event.toolName && t.status === "running"
                  ? { ...t, status: "done", result: event.result }
                  : t
              )
            );
            break;
          case "message_done":
            setIsStreaming(false);
            setStreamingText("");
            setToolActivities([]);
            queryClient.invalidateQueries({
              queryKey: ["chat-messages", siteId, convId],
            });
            queryClient.invalidateQueries({
              queryKey: ["chat-conversations", siteId],
            });
            break;
          case "error":
            setError(event.message);
            setIsStreaming(false);
            break;
        }
      },
      () => {
        setIsStreaming(false);
      },
      (err) => {
        setError(err.message);
        setIsStreaming(false);
      }
    );

    abortControllerRef.current = controller;
  }, [inputValue, isStreaming, activeConversationId, siteId, queryClient]);

  const handleStop = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: "short" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const toolDisplayNames: Record<string, string> = {
    get_site_overview: "Getting site overview",
    query_pipeline: "Searching pipeline",
    get_pipeline_item: "Loading pipeline item",
    query_agents: "Checking agents",
    query_issues: "Searching issues",
    query_reports: "Loading reports",
    query_link_prospects: "Searching link prospects",
    query_activity: "Loading activity",
    create_pipeline_item: "Creating pipeline item",
    query_tasks: "Checking tasks",
  };

  return (
    <div className="flex h-[calc(100vh-0px)] -m-8">
      {/* Sidebar */}
      <div
        className={`${
          sidebarOpen ? "w-72" : "w-0"
        } flex-shrink-0 border-r border-slate-200 bg-slate-50/50 flex flex-col transition-all duration-200 overflow-hidden`}
      >
        <div className="p-3 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">Conversations</h2>
          <button
            onClick={() => {
              setActiveConversationId(null);
              setStreamingText("");
              setToolActivities([]);
              setError(null);
            }}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {conversations.length === 0 && (
            <div className="p-4 text-sm text-slate-400 text-center">
              No conversations yet
            </div>
          )}
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center gap-2 px-3 py-2.5 cursor-pointer border-b border-slate-100 transition-colors ${
                activeConversationId === conv.id
                  ? "bg-white border-l-2 border-l-slate-900"
                  : "hover:bg-white/70"
              }`}
              onClick={() => {
                setActiveConversationId(conv.id);
                setStreamingText("");
                setToolActivities([]);
                setError(null);
              }}
            >
              <MessageSquare className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm text-slate-700 truncate">{conv.title}</div>
                <div className="text-xs text-slate-400">{formatTime(conv.updatedAt)}</div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation.mutate(conv.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-red-500 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 bg-white">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-1 rounded hover:bg-slate-100 text-slate-500 transition-colors"
          >
            <ChevronRight
              className={`w-4 h-4 transition-transform ${sidebarOpen ? "rotate-180" : ""}`}
            />
          </button>
          <MessageSquare className="w-5 h-5 text-slate-400" />
          <h1 className="text-sm font-medium text-slate-700">
            {activeConversationId
              ? conversations.find((c) => c.id === activeConversationId)?.title || "Chat"
              : "New Conversation"}
          </h1>
        </div>

        {/* Messages area */}
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="max-w-3xl mx-auto space-y-4">
            {!activeConversationId && messages.length === 0 && !isStreaming && (
              <div className="flex flex-col items-center justify-center h-full py-20 text-center">
                <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                  <MessageSquare className="w-6 h-6 text-slate-400" />
                </div>
                <h2 className="text-lg font-medium text-slate-700 mb-1">
                  Ask about your site
                </h2>
                <p className="text-sm text-slate-400 max-w-md">
                  Chat with an AI assistant that has access to your content pipeline, agents,
                  technical issues, reports, and more.
                </p>
                <div className="grid grid-cols-2 gap-2 mt-6 max-w-lg">
                  {[
                    "What's the current state of the content pipeline?",
                    "Show me all critical technical issues",
                    "Which agents have run recently?",
                    "Summarize the latest reports",
                  ].map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => {
                        setInputValue(suggestion);
                        textareaRef.current?.focus();
                      }}
                      className="text-left text-xs text-slate-500 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} toolDisplayNames={toolDisplayNames} />
            ))}

            {/* Tool activities during streaming */}
            {toolActivities.length > 0 && (
              <div className="space-y-1 pl-1">
                {toolActivities.map((tool, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                    {tool.status === "running" ? (
                      <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
                    ) : (
                      <Check className="w-3 h-3 text-green-500" />
                    )}
                    <span className={tool.status === "done" ? "text-slate-400" : "text-slate-600"}>
                      {toolDisplayNames[tool.name] || tool.name}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Streaming assistant response */}
            {isStreaming && streamingText && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <div className="flex-1 min-w-0 bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3">
                  <div className="prose prose-sm prose-slate max-w-none text-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {streamingText}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>
            )}

            {/* Streaming indicator when waiting for first text */}
            {isStreaming && !streamingText && toolActivities.length === 0 && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
                </div>
                <div className="flex items-center gap-1 py-3 px-1">
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0ms]" />
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:150ms]" />
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:300ms]" />
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                <X className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <div className="flex-1">{error}</div>
                <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input area */}
        <div className="border-t border-slate-200 bg-white px-4 py-3">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your site's SEO data..."
                  disabled={isStreaming}
                  rows={1}
                  className="w-full resize-none rounded-xl border border-slate-300 px-4 py-3 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:opacity-50 disabled:bg-slate-50 transition-colors"
                />
              </div>
              {isStreaming ? (
                <button
                  onClick={handleStop}
                  className="flex items-center justify-center w-10 h-10 rounded-xl bg-red-500 text-white hover:bg-red-600 transition-colors flex-shrink-0"
                >
                  <Square className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!inputValue.trim()}
                  className="flex items-center justify-center w-10 h-10 rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-slate-900 transition-colors flex-shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1.5 text-center">
              Press Enter to send, Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  toolDisplayNames,
}: {
  message: ChatMessage;
  toolDisplayNames: Record<string, string>;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] bg-slate-900 text-white rounded-2xl rounded-br-sm px-4 py-3 text-sm whitespace-pre-wrap">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-3">
      <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0 mt-0.5">
        <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
      </div>
      <div className="flex-1 min-w-0">
        {/* Tool calls display */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="space-y-1 mb-2">
            {message.toolCalls.map((tool: ChatToolCall, i: number) => (
              <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                <Wrench className="w-3 h-3" />
                <span>{toolDisplayNames[tool.name] || tool.name}</span>
              </div>
            ))}
          </div>
        )}
        <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-4 py-3">
          <div className="prose prose-sm prose-slate max-w-none text-sm [&_table]:text-xs [&_table]:border-collapse [&_th]:border [&_th]:border-slate-200 [&_th]:px-2 [&_th]:py-1 [&_th]:bg-slate-50 [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_pre]:bg-slate-50 [&_pre]:rounded-lg [&_pre]:p-3 [&_code]:text-xs [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:list-disc [&_ol]:list-decimal [&_li]:my-0.5 [&_p]:my-2 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_h1]:text-base [&_h2]:text-sm [&_h3]:text-sm [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-3 [&_blockquote]:text-slate-500">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          </div>
        </div>
        {message.inputTokens != null && (
          <div className="text-xs text-slate-300 mt-1 px-1">
            {message.inputTokens.toLocaleString()} in / {message.outputTokens?.toLocaleString()} out
          </div>
        )}
      </div>
    </div>
  );
}
