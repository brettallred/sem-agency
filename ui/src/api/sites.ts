import { api } from "./client";
import type { Site, ApiResponse, ApiListResponse } from "@sem-agency/shared";

export const sitesApi = {
  list: () => api.get<ApiListResponse<Site>>("/sites"),
  get: (id: string) => api.get<ApiResponse<Site>>(`/sites/${id}`),
  create: (data: { name: string; domain: string }) =>
    api.post<ApiResponse<Site>>("/sites", data),
  update: (id: string, data: Partial<Site>) =>
    api.patch<ApiResponse<Site>>(`/sites/${id}`, data),
  delete: (id: string) => api.delete(`/sites/${id}`),
};
