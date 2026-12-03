import { client, publicClient } from "./client";

export const teamRoles = {
  campaign_user: "Campaign user",
  audience_manager: "Audience manager",
  mailer_admin: "Mailer admin",
} as const;

export type TeamRole = keyof typeof teamRoles;

export interface TeamAccount {
  id: number;
  username: string;
  email: string;
  role: TeamRole;
  status: "active" | "invited" | "inactive";
  expires_at: string | null;
  can_manage: boolean;
}

export interface TeamInvitation {
  invitation_url: string;
  expires_at: string;
}

const usersPath = "/api/email/team/users/";

export const teamApi = {
  list: async () => (await client.get<TeamAccount[]>(usersPath)).data,
  create: async (account: {
    username: string;
    email: string;
    role: TeamRole;
  }) => (await client.post<TeamInvitation>(usersPath, account)).data,
  change: async (
    id: number,
    change: { role: TeamRole } | { deactivate: true },
  ) => (await client.patch<TeamAccount>(usersPath + id + "/", change)).data,
  replaceInvitation: async (id: number) =>
    (await client.post<TeamInvitation>(usersPath + id + "/invite/")).data,
  accept: async (token: string, password: string) =>
    publicClient.post("/api/email/team/accept-invite/", { token, password }),
};
