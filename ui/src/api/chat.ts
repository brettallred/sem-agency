import { api } from "./client";
import type {
  ChatConversation,
  ChatMessage,
  ChatStreamEvent,
  ApiResponse,
  ApiListResponse,
} from "@sem-agency/shared";

export const chatApi = {
  listConversations: (siteId: string) =>
    api.get<ApiListResponse<ChatConversation>>(`/sites/${siteId}/chat`),

  createConversation: (siteId: string) =>
    api.post<ApiResponse<ChatConversation>>(`/sites/${siteId}/chat`, {}),

  getMessages: (siteId: string, conversationId: string) =>
    api.get<ApiListResponse<ChatMessage>>(
      `/sites/${siteId}/chat/${conversationId}/messages`
    ),

  deleteConversation: (siteId: string, conversationId: string) =>
    api.delete<void>(`/sites/${siteId}/chat/${conversationId}`),

  updateConversation: (siteId: string, conversationId: string, data: { title: string }) =>
    api.patch<ApiResponse<ChatConversation>>(
      `/sites/${siteId}/chat/${conversationId}`,
      data
    ),
};

export function streamMessage(
  siteId: string,
  conversationId: string,
  message: string,
  onEvent: (event: ChatStreamEvent) => void,
  onDone: () => void,
  onError: (err: Error) => void
): AbortController {
  const controller = new AbortController();

  fetch(`/api/sites/${siteId}/chat/${conversationId}/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
    signal: controller.signal,
  })
    .then(async (res) => {
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Chat failed (${res.status}): ${text}`);
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const event: ChatStreamEvent = JSON.parse(line.slice(6));
              onEvent(event);
            } catch {
              // skip malformed events
            }
          }
        }
      }
      // Process any remaining buffer
      if (buffer.startsWith("data: ")) {
        try {
          const event: ChatStreamEvent = JSON.parse(buffer.slice(6));
          onEvent(event);
        } catch {
          // skip
        }
      }
      onDone();
    })
    .catch((err) => {
      if (err.name !== "AbortError") onError(err);
    });

  return controller;
}
