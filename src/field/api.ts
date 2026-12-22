import axios, { type AxiosError } from "axios";
import { baseURL, normalizeError } from "../api/client";

export { normalizeError };

/* Labels ------------------------------------------------------------------ */

export const REGIONS = [
  "Ahafo",
  "Ashanti",
  "Bono",
  "Bono East",
  "Central",
  "Eastern",
  "Greater Accra",
  "North East",
  "Northern",
  "Oti",
  "Savannah",
  "Upper East",
  "Upper West",
  "Volta",
  "Western",
  "Western North",
] as const;

export const KINDS = {
  company: "Company",
  school: "School or university",
  hospital: "Hospital or clinic",
  government: "Government agency",
  ngo: "NGO",
  religious: "Church or mosque",
  other: "Other",
} as const;

export const PURPOSES = {
  first_visit: "First visit",
  follow_up: "Follow-up",
  presentation: "Presentation",
  proposal_delivery: "Proposal delivery",
  contract_signing: "Contract signing",
  other: "Other",
} as const;

export const OUTCOMES = {
  interested: "Interested",
  needs_follow_up: "Needs follow-up",
  proposal_requested: "Proposal requested",
  deal_won: "Deal won",
  not_interested: "Not interested",
  deal_lost: "Deal lost",
} as const;

export type Kind = keyof typeof KINDS;
export type Purpose = keyof typeof PURPOSES;
export type Outcome = keyof typeof OUTCOMES;

/* Types ------------------------------------------------------------------- */

export interface PersonBrief {
  id: number;
  name: string;
}
export interface TeamBrief {
  id: number;
  name: string;
  is_lead?: boolean;
}
export interface Me {
  id: number;
  username: string;
  name: string;
  email: string;
  phone: string;
  is_manager: boolean;
  is_mailer_admin: boolean;
  teams: TeamBrief[];
}
export interface Person {
  id: number;
  username: string;
  name: string;
  email: string;
  phone: string;
  role: "staff" | "manager";
  status: "pending" | "active" | "rejected" | "suspended";
  mailer_access: boolean;
  created_at: string;
  last_login: string | null;
  teams: TeamBrief[];
}
export interface Team {
  id: number;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  members: (PersonBrief & { is_lead: boolean; joined_at: string })[];
}
export interface TeamListing {
  id: number;
  name: string;
  description: string;
  member_count: number;
}
export interface JoinRequest {
  id: number;
  team: PersonBrief;
  person: PersonBrief;
  message: string;
  status: "pending" | "approved" | "declined" | "cancelled";
  created_at: string;
  decided_at: string | null;
  decided_by: PersonBrief | null;
  reason: string;
}
export interface Organization {
  id: number;
  name: string;
  kind: Kind;
  sector: string;
  region: string;
  town: string;
  address: string;
  contact_name: string;
  contact_role: string;
  contact_phone: string;
  contact_email: string;
  created_at: string;
  updated_at: string;
  visit_count: number;
  last_visit_at: string | null;
}
export type OrganizationInput = Pick<
  Organization,
  | "name"
  | "kind"
  | "sector"
  | "region"
  | "town"
  | "address"
  | "contact_name"
  | "contact_role"
  | "contact_phone"
  | "contact_email"
>;
export interface HistoryEntry {
  at: string;
  action: string;
  actor: string;
  changes: Record<string, [unknown, unknown]>;
  reason: string;
}
export interface Visit {
  id: number;
  organization: {
    id: number;
    name: string;
    town: string;
    region: string;
    kind: Kind;
  };
  visited_at: string;
  mode: "solo" | "team";
  team: TeamBrief | null;
  participants: PersonBrief[];
  purpose: Purpose;
  met_name: string;
  met_role: string;
  outcome: Outcome;
  interest: number | null;
  notes: string;
  next_step: string;
  follow_up_on: string | null;
  deal_value: string | null;
  latitude: string | null;
  longitude: string | null;
  location_accuracy: number | null;
  author: PersonBrief;
  created_at: string;
  updated_at: string;
  is_void: boolean;
  voided_at: string | null;
  void_reason: string;
  can_edit: boolean;
  history?: HistoryEntry[];
}
export interface VisitInput {
  organization: number;
  visited_at: string;
  mode: "solo" | "team";
  team: number | null;
  participants: number[];
  purpose: Purpose;
  met_name: string;
  met_role: string;
  outcome: Outcome;
  interest: number | null;
  notes: string;
  next_step: string;
  follow_up_on: string | null;
  deal_value: string | null;
  latitude: string | null;
  longitude: string | null;
  location_accuracy: number | null;
  reason?: string;
}
export interface Summary {
  visits: number;
  organizations: number;
  new_organizations: number;
  proposals_requested: number;
  deals_won: number;
  deal_value_won: string;
  outcomes: Partial<Record<Outcome, number>>;
}
export interface Performance {
  period: { from: string; to: string };
  scope: { type: "me" | "team" | "all"; id?: number; name: string };
  totals: Summary;
  daily: { date: string; visits: number }[];
  regions: { region: string; visits: number }[];
  organizations: { id: number; name: string; visits: number }[];
  people?: (Summary & PersonBrief)[];
  teams?: (Summary & PersonBrief)[];
}
export type ExportKind = "pdf" | "xlsx";
export interface AuditEntry {
  id: number;
  at: string;
  action: string;
  actor: string;
  actor_id: number | null;
  target_type: string;
  target_id: string;
  target_label: string;
  changes: Record<string, [unknown, unknown]>;
  reason: string;
  ip: string | null;
  user_agent: string;
}
export interface Page<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

/* Drafts ------------------------------------------------------------------ */

export const DRAFT_PREFIX = "greenhaul_field_visit_draft_v1:";

/** Drafts belong to one person, so a shared phone never shows someone else's report. */
export function clearVisitDrafts() {
  try {
    const storage = window.localStorage;
    const keys = Array.from({ length: storage.length }, (_, n) =>
      storage.key(n),
    );
    keys
      .filter((key): key is string => Boolean(key?.startsWith(DRAFT_PREFIX)))
      .forEach((key) => storage.removeItem(key));
  } catch {
    // Storage unavailable: nothing was saved.
  }
}

/* Session ----------------------------------------------------------------- */

const TOKENS_KEY = "greenhaul_field_tokens_v1";
type Tokens = { access: string; refresh: string };

function readTokens(): Tokens {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(TOKENS_KEY) || "null",
    );
    if (
      typeof parsed?.access === "string" &&
      typeof parsed?.refresh === "string"
    )
      return parsed;
  } catch {
    // Ignore unreadable storage.
  }
  return { access: "", refresh: "" };
}

let tokens = readTokens();
const listeners = new Set<() => void>();
let refreshing: Promise<string> | null = null;

export const fieldSession = {
  get: () => tokens.access,
  set(next: Tokens) {
    tokens = next;
    try {
      window.localStorage.setItem(TOKENS_KEY, JSON.stringify(next));
    } catch {
      // Storage may be unavailable in private browsing.
    }
    listeners.forEach((fn) => fn());
  },
  clear() {
    tokens = { access: "", refresh: "" };
    try {
      window.localStorage.removeItem(TOKENS_KEY);
    } catch {
      // Ignore.
    }
    listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

const open = axios.create({ baseURL, timeout: 40000 });
export const fieldClient = axios.create({ baseURL, timeout: 40000 });

fieldClient.interceptors.request.use((config) => {
  if (tokens.access) config.headers.Authorization = `Bearer ${tokens.access}`;
  return config;
});
fieldClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as
      (NonNullable<typeof error.config> & { _retried?: boolean }) | undefined;
    if (error.response?.status !== 401 || !original || original._retried) {
      return Promise.reject(error);
    }
    if (!tokens.refresh) {
      fieldSession.clear();
      return Promise.reject(error);
    }
    original._retried = true;
    try {
      refreshing ??= open
        .post<{ access: string }>("/api/field/auth/token/refresh/", {
          refresh: tokens.refresh,
        })
        .then(({ data }) => {
          fieldSession.set({ ...tokens, access: data.access });
          return data.access;
        })
        .finally(() => {
          refreshing = null;
        });
      original.headers.Authorization = `Bearer ${await refreshing}`;
      return fieldClient.request(original);
    } catch (refreshError) {
      fieldSession.clear();
      return Promise.reject(refreshError);
    }
  },
);

/* Endpoints --------------------------------------------------------------- */

const F = "/api/field";
const get = <T>(url: string, params?: object) =>
  fieldClient.get<T>(F + url, { params }).then((r) => r.data);

export const fieldApi = {
  async login(username: string, password: string) {
    const { data } = await open.post<Tokens>(F + "/auth/token/", {
      username,
      password,
    });
    fieldSession.set(data);
  },
  signup: (values: {
    full_name: string;
    username: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    open
      .post<{ detail: string }>(F + "/auth/signup/", values)
      .then((r) => r.data),
  me: () => get<Me>("/me/"),

  visits: (params: Record<string, string | number | undefined> = {}) =>
    get<Page<Visit>>("/visits/", params),
  visit: (id: number | string) => get<Visit>(`/visits/${id}/`),
  createVisit: (input: VisitInput) =>
    fieldClient.post<Visit>(F + "/visits/", input).then((r) => r.data),
  updateVisit: (id: number, input: VisitInput) =>
    fieldClient.put<Visit>(`${F}/visits/${id}/`, input).then((r) => r.data),
  voidVisit: (id: number, reason: string) =>
    fieldClient
      .post<Visit>(`${F}/visits/${id}/void/`, { reason })
      .then((r) => r.data),
  followUps: (scope: "me" | "all" = "me") =>
    get<Visit[]>("/follow-ups/", { scope }),

  organizations: (params: Record<string, string | number | undefined> = {}) =>
    get<Page<Organization>>("/organizations/", params),
  organization: (id: number | string) =>
    get<Organization>(`/organizations/${id}/`),
  createOrganization: (input: OrganizationInput) =>
    fieldClient
      .post<Organization>(F + "/organizations/", input)
      .then((r) => r.data),
  updateOrganization: (id: number, input: Partial<OrganizationInput>) =>
    fieldClient
      .patch<Organization>(`${F}/organizations/${id}/`, input)
      .then((r) => r.data),

  performance: (params: { scope: string; from: string; to: string }) =>
    get<Performance>("/performance/", params),

  teams: () => get<Team[]>("/teams/"),
  team: (id: number | string) => get<Team>(`/teams/${id}/`),
  createTeam: (input: { name: string; description: string }) =>
    fieldClient.post<Team>(F + "/teams/", input).then((r) => r.data),
  updateTeam: (id: number, input: Partial<Team>) =>
    fieldClient.patch<Team>(`${F}/teams/${id}/`, input).then((r) => r.data),
  setMember: (team: number, user: number, is_lead: boolean) =>
    fieldClient
      .post<Team>(`${F}/teams/${team}/members/`, { user, is_lead })
      .then((r) => r.data),
  removeMember: (team: number, user: number) =>
    fieldClient.delete(`${F}/teams/${team}/members/${user}/`),

  teamDirectory: () => get<TeamListing[]>("/teams/directory/"),
  joinRequests: (status?: JoinRequest["status"]) =>
    get<JoinRequest[]>("/join-requests/", { status }),
  askToJoin: (team: number, message: string) =>
    fieldClient
      .post<JoinRequest>(F + "/join-requests/", { team, message })
      .then((r) => r.data),
  cancelJoin: (id: number) =>
    fieldClient
      .post<JoinRequest>(`${F}/join-requests/${id}/cancel/`)
      .then((r) => r.data),
  approveJoin: (id: number) =>
    fieldClient
      .post<JoinRequest>(`${F}/join-requests/${id}/approve/`)
      .then((r) => r.data),
  declineJoin: (id: number, reason: string) =>
    fieldClient
      .post<JoinRequest>(`${F}/join-requests/${id}/decline/`, { reason })
      .then((r) => r.data),

  people: (status?: string) => get<Person[]>("/people/", { status }),
  changePerson: (
    id: number,
    change: Partial<Pick<Person, "status" | "role" | "mailer_access">> & {
      reason?: string;
    },
  ) =>
    fieldClient.patch<Person>(`${F}/people/${id}/`, change).then((r) => r.data),

  exportReport: (
    kind: ExportKind,
    params: { scope: string; from: string; to: string },
  ) =>
    fieldClient
      .get<Blob>(`${F}/export/${kind}/`, {
        params,
        responseType: "blob",
        timeout: 120000,
      })
      .then((r) => r.data)
      .catch(async (error: AxiosError) => {
        // Problems arrive as a file too; read them back so people see the reason.
        const body = error.response?.data;
        if (error.response && body instanceof Blob)
          error.response.data = JSON.parse(
            await body.text().catch(() => "{}"),
          ) as unknown;
        throw error;
      }),

  pushSettings: () => get<{ public_key: string }>("/push/"),
  pushSubscribe: (subscription: PushSubscriptionJSON) =>
    fieldClient.post(F + "/push/subscribe/", {
      endpoint: subscription.endpoint,
      keys: subscription.keys,
    }),
  pushUnsubscribe: (endpoint: string) =>
    fieldClient.post(F + "/push/unsubscribe/", { endpoint }),
  pushTest: () => fieldClient.post(F + "/push/test/"),

  audit: (params: Record<string, string | number | undefined>) =>
    get<Page<AuditEntry>>("/audit/", params),
};

/* Formatting -------------------------------------------------------------- */

export function isoDate(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function daysAgo(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return isoDate(date);
}
export const formatDay = (value: string) =>
  new Date(
    value.length === 10 ? value + "T00:00:00" : value,
  ).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
export const formatTime = (value: string) =>
  new Date(value).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
export const formatMoney = (value: string | number) =>
  `GHS ${Number(value).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
