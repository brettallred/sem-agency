import { api } from "./client";
import type { PipelineItem, ApiResponse, ApiListResponse } from "@sem-agency/shared";

export const pipelineApi = {
  list: (siteId: string, state?: string) =>
    api.get<ApiListResponse<PipelineItem>>(
      `/sites/${siteId}/pipeline${state ? `?state=${state}` : ""}`
    ),
  get: (siteId: string, itemId: string) =>
    api.get<ApiResponse<PipelineItem>>(`/sites/${siteId}/pipeline/${itemId}`),
  create: (siteId: string, data: Partial<PipelineItem>) =>
    api.post<ApiResponse<PipelineItem>>(`/sites/${siteId}/pipeline`, data),
  update: (siteId: string, itemId: string, data: Partial<PipelineItem>) =>
    api.patch<ApiResponse<PipelineItem>>(
      `/sites/${siteId}/pipeline/${itemId}`,
      data
    ),
};
