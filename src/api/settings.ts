import { client, publicClient } from "./client";
import type { ProviderStatus } from "./types";
export interface WorkspaceSender {
  from_name: string;
  signature: string;
}
export const settingsApi = {
  sender: async () =>
    (await client.get<WorkspaceSender>("/api/email/settings/sender/")).data,
  saveSender: async (values: WorkspaceSender) =>
    (await client.put<WorkspaceSender>("/api/email/settings/sender/", values))
      .data,
  get: async () =>
    (await client.get<ProviderStatus>("/api/email/settings/status/")).data,
};
export const unsubscribeApi = {
  get: async (token: string) =>
    (
      await publicClient.get<{ detail: string }>(
        `/api/email/unsubscribe/${encodeURIComponent(token)}/`,
      )
    ).data,
};
