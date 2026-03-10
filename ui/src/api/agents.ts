import { api } from "./client";
import type { Agent, AgentRun, AgentPrompt, ApiResponse, ApiListResponse } from "@sem-agency/shared";

export const agentsApi = {
  list: (siteId: string) =>
    api.get<ApiListResponse<Agent>>(`/sites/${siteId}/agents`),
  get: (siteId: string, agentId: string) =>
    api.get<ApiResponse<Agent>>(`/sites/${siteId}/agents/${agentId}`),
  update: (siteId: string, agentId: string, data: Partial<Agent>) =>
    api.patch<ApiResponse<Agent>>(`/sites/${siteId}/agents/${agentId}`, data),
  runs: (siteId: string, agentId: string, limit = 20) =>
    api.get<ApiListResponse<AgentRun>>(
      `/sites/${siteId}/agents/${agentId}/runs?limit=${limit}`
    ),
  getPrompt: (siteId: string, agentId: string) =>
    api.get<ApiResponse<AgentPrompt>>(`/sites/${siteId}/agents/${agentId}/prompt`),
};
