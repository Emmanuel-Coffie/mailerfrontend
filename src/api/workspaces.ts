import { client } from "./client";

export const workspacesApi = {
  get: async () =>
    (
      await client.get<{
        can_switch: boolean;
        can_manage_audience: boolean;
        users: { id: number; username: string }[];
      }>("/api/email/workspaces/")
    ).data,
};
