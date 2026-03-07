import { api } from "./client";

export interface SecretEntry {
  id: string;
  key: string;
  siteId: string;
  hasValue: boolean;
  createdAt: string;
  updatedAt: string;
}

export const secretsApi = {
  list: (siteId: string) =>
    api.get<{ data: SecretEntry[]; total: number }>(`/sites/${siteId}/secrets`),
  set: (siteId: string, key: string, value: string) =>
    api.put(`/sites/${siteId}/secrets/${key}`, { value }),
  delete: (siteId: string, key: string) =>
    api.delete(`/sites/${siteId}/secrets/${key}`),
};
