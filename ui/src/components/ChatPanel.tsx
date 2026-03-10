import { useState, useRef, useEffect, useCallback } from "react";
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
  X,
  ChevronLeft,
  History,
  Sparkles,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { chatApi, streamMessage } from "../api/chat";
import type {
  ChatMessage,
  ChatStreamEvent,
  ChatToolCall,
} from "@sem-agency/shared";

interface ToolActivity {
  name: string;
  status: "running" | "done";
  result?: string;
}

interface ChatPanelProps {
  siteId: string;
  pageContext?: string;
  isOpen: boolean;
  onClose: () => void;
}

type View = "chat" | "history";

export function ChatPanel({ siteId, pageContext, isOpen, onClose }: ChatPanelProps) {
  const queryClient = useQueryClient();

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [toolActivities, setToolActivities] = useState<ToolActivity[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("chat");

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Queries
  const { data: conversationsData } = useQuery({
    queryKey: ["chat-conversations", siteId],
    queryFn: () => chatApi.listConversations(siteId),
    enabled: isOpen,
  });
  const conversations = conversationsData?.data ?? [];

  const { data: messagesData } = useQuery({
    queryKey: ["chat-messages", siteId, activeConversationId],
    queryFn: () => chatApi.getMessages(siteId, activeConversationId!),
    enabled: !!activeConversationId && isOpen,
  });
  const messages = messagesData?.data ?? [];

  const deleteConversation = useMutation({
    mutationFn: (id: string) => chatApi.deleteConversation(siteId, id),
    onSuccess: (_, id) => {
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setView("chat");
      }
      queryClient.invalidateQueries({ queryKey: ["chat-conversations", siteId] });
    },
  });

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingText, toolActivities]);

  // Focus textarea when panel opens or conversation changes
  useEffect(() => {
    if (isOpen && view === "chat") {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [isOpen, activeConversationId, view]);

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setInputValue(e.target.value);
      const el = e.target;
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 160) + "px";
    },
    []
  );

  const handleSend = useCallback(async () => {
    const text = inputValue.trim();
    if (!text || isStreaming) return;

    setError(null);
    let convId = activeConversationId;

    if (!convId) {
      try {
        const result = await chatApi.createConversation(siteId);
        convId = result.data.id;
        setActiveConversationId(convId);
        queryClient.invalidateQueries({ queryKey: ["chat-conversations", siteId] });
      } catch (err: any) {
        setError(err.message);
        return;
      }
    }

    // Build message with page context for the first message in a conversation
    const isFirstMessage = messages.length === 0;
    let messageToSend = text;
    if (isFirstMessage && pageContext) {
      messageToSend = `[Context: ${pageContext}]\n\n${text}`;
    }

    setInputValue("");
    setIsStreaming(true);
    setStreamingText("");
    setToolActivities([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    // Optimistic user message (show the original text, not the context-prefixed version)
    queryClient.setQueryData(
      ["chat-messages", siteId, convId],
      (old: any) => {
        const optimisticMsg: ChatMessage = {
          id: "optimistic-" + Date.now(),
          conversationId: convId!,
          siteId,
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
      siteId,
      convId,
      messageToSend,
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
  }, [inputValue, isStreaming, activeConversationId, siteId, messages.length, pageContext, queryClient]);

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
      // Escape closes panel
      if (e.key === "Escape") {
        onClose();
      }
    },
    [handleSend, onClose]
  );

  const startNewChat = useCallback(() => {
    setActiveConversationId(null);
    setStreamingText("");
    setToolActivities([]);
    setError(null);
    setView("chat");
  }, []);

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

  // Context-aware suggestions based on page
  const getSuggestions = (): string[] => {
    if (!pageContext) {
      return [
        "What's the pipeline status?",
        "Any critical issues?",
        "Summarize recent activity",
      ];
    }
    if (pageContext.includes("pipeline")) {
      return [
        "Which articles need attention?",
        "What's stuck in review?",
        "Suggest new content topics",
      ];
    }
    if (pageContext.includes("agents")) {
      return [
        "Which agents ran recently?",
        "Any agents with errors?",
        "What's the next scheduled task?",
      ];
    }
    if (pageContext.includes("issues")) {
      return [
        "Summarize critical issues",
        "What should I fix first?",
        "Any recurring issue patterns?",
      ];
    }
    if (pageContext.includes("reports")) {
      return [
        "Summarize the latest report",
        "How is traffic trending?",
        "Any performance anomalies?",
      ];
    }
    if (pageContext.includes("links")) {
      return [
        "Best link prospects?",
        "Outreach status update",
        "High DR prospects available?",
      ];
    }
    return [
      "What's the pipeline status?",
      "Any critical issues?",
      "Summarize recent activity",
    ];
  };

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/20 z-40 transition-opacity"
          onClick={onClose}
        />
      )}

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-[440px] max-w-[calc(100vw-80px)] bg-white border-l border-slate-200 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50/80">
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-500 transition-colors"
            title="Close chat"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-semibold text-slate-700 truncate">
              {view === "history"
                ? "Conversations"
                : activeConversationId
                  ? conversations.find((c) => c.id === activeConversationId)?.title || "Chat"
                  : "New Chat"}
            </h2>
            {pageContext && view === "chat" && !activeConversationId && (
              <p className="text-xs text-slate-400 truncate">{pageContext}</p>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setView(view === "history" ? "chat" : "history")}
              className={`p-1.5 rounded-lg transition-colors ${
                view === "history"
                  ? "bg-slate-200 text-slate-700"
                  : "hover:bg-slate-200/70 text-slate-400"
              }`}
              title="Conversation history"
            >
              <History className="w-4 h-4" />
            </button>
            <button
              onClick={startNewChat}
              className="p-1.5 rounded-lg hover:bg-slate-200/70 text-slate-400 transition-colors"
              title="New chat"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* History view */}
        {view === "history" && (
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 && (
              <div className="p-6 text-sm text-slate-400 text-center">
                No conversations yet
              </div>
            )}
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center gap-3 px-4 py-3 cursor-pointer border-b border-slate-100 transition-colors ${
                  activeConversationId === conv.id
                    ? "bg-blue-50/50 border-l-2 border-l-blue-500"
                    : "hover:bg-slate-50"
                }`}
                onClick={() => {
                  setActiveConversationId(conv.id);
                  setStreamingText("");
                  setToolActivities([]);
                  setError(null);
                  setView("chat");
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
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-red-500 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Chat view */}
        {view === "chat" && (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <div className="space-y-3">
                {/* Empty state */}
                {!activeConversationId && messages.length === 0 && !isStreaming && (
                  <div className="flex flex-col items-center pt-8 pb-4 text-center">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mb-3 shadow-lg shadow-blue-500/20">
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-700 mb-1">
                      Ask anything about your site
                    </h3>
                    <p className="text-xs text-slate-400 mb-4 px-4">
                      I have access to your pipeline, agents, issues, reports, and more.
                    </p>
                    <div className="w-full space-y-1.5">
                      {getSuggestions().map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => {
                            setInputValue(suggestion);
                            textareaRef.current?.focus();
                          }}
                          className="w-full text-left text-xs text-slate-500 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <PanelMessageBubble key={msg.id} message={msg} toolDisplayNames={toolDisplayNames} />
                ))}

                {/* Tool activities */}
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

                {/* Streaming response */}
                {isStreaming && streamingText && (
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Sparkles className="w-3 h-3 text-white" />
                    </div>
                    <div className="flex-1 min-w-0 bg-slate-50 rounded-2xl rounded-tl-sm px-3 py-2.5">
                      <div className="prose prose-sm prose-slate max-w-none text-[13px] leading-relaxed">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {streamingText}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}

                {/* Waiting indicator */}
                {isStreaming && !streamingText && toolActivities.length === 0 && (
                  <div className="flex gap-2">
                    <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-3 h-3 text-white" />
                    </div>
                    <div className="flex items-center gap-1 py-2 px-1">
                      <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0ms]" />
                      <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:150ms]" />
                      <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                )}

                {/* Error */}
                {error && (
                  <div className="flex items-start gap-2 px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    <X className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">{error}</div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Input */}
            <div className="border-t border-slate-200 bg-white px-3 py-2.5">
              <div className="flex items-end gap-2">
                <textarea
                  ref={textareaRef}
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your site..."
                  disabled={isStreaming}
                  rows={1}
                  className="flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 disabled:opacity-50 disabled:bg-slate-50 transition-colors"
                />
                {isStreaming ? (
                  <button
                    onClick={handleStop}
                    className="flex items-center justify-center w-9 h-9 rounded-xl bg-red-500 text-white hover:bg-red-600 transition-colors flex-shrink-0"
                  >
                    <Square className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={handleSend}
                    disabled={!inputValue.trim()}
                    className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 disabled:opacity-30 disabled:hover:from-blue-500 disabled:hover:to-indigo-600 transition-all flex-shrink-0 shadow-sm"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-300 mt-1 text-center">
                Enter to send &middot; Shift+Enter for new line &middot; Esc to close
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function PanelMessageBubble({
  message,
  toolDisplayNames,
}: {
  message: ChatMessage;
  toolDisplayNames: Record<string, string>;
}) {
  // Strip context prefix from displayed user messages
  const displayContent =
    message.role === "user"
      ? message.content.replace(/^\[Context:.*?\]\n\n/, "")
      : message.content;

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] bg-slate-900 text-white rounded-2xl rounded-br-sm px-3 py-2 text-[13px] whitespace-pre-wrap">
          {displayContent}
        </div>
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Sparkles className="w-3 h-3 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="space-y-0.5 mb-1.5">
            {message.toolCalls.map((tool: ChatToolCall, i: number) => (
              <div key={i} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Wrench className="w-2.5 h-2.5" />
                <span>{toolDisplayNames[tool.name] || tool.name}</span>
              </div>
            ))}
          </div>
        )}
        <div className="bg-slate-50 rounded-2xl rounded-tl-sm px-3 py-2.5">
          <div className="prose prose-sm prose-slate max-w-none text-[13px] leading-relaxed [&_table]:text-[11px] [&_table]:border-collapse [&_th]:border [&_th]:border-slate-200 [&_th]:px-1.5 [&_th]:py-0.5 [&_th]:bg-slate-100 [&_td]:border [&_td]:border-slate-200 [&_td]:px-1.5 [&_td]:py-0.5 [&_pre]:bg-white [&_pre]:rounded-lg [&_pre]:p-2 [&_pre]:text-[11px] [&_code]:text-[11px] [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:rounded [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:list-disc [&_ol]:list-decimal [&_li]:my-0.5 [&_p]:my-1.5 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0 [&_h1]:text-sm [&_h2]:text-[13px] [&_h3]:text-[13px] [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_a]:text-blue-600 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-slate-300 [&_blockquote]:pl-2 [&_blockquote]:text-slate-500">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {displayContent}
            </ReactMarkdown>
          </div>
        </div>
      </div>
    </div>
  );
}
