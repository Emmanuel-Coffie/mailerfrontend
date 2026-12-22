import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routes } from "../App";
import {
  daysAgo,
  fieldApi,
  fieldSession,
  type Me,
  type Organization,
  type Performance,
  type Visit,
} from "../field/api";
import { pushState, turnOnPush } from "../field/push";
import { session } from "../api/client";

const me: Me = {
  id: 3,
  username: "ama",
  name: "Ama Owusu",
  email: "ama@example.com",
  phone: "0241234567",
  is_manager: false,
  is_mailer_admin: false,
  teams: [{ id: 1, name: "North", is_lead: false }],
};

const week: Performance = {
  period: { from: "2026-12-08", to: "2026-12-14" },
  scope: { type: "me", name: "Ama Owusu" },
  totals: {
    visits: 3,
    organizations: 2,
    new_organizations: 1,
    proposals_requested: 1,
    deals_won: 0,
    deal_value_won: "0.00",
    outcomes: { interested: 2, proposal_requested: 1 },
  },
  daily: Array.from({ length: 7 }, (_, i) => ({
    date: `2026-12-${String(8 + i).padStart(2, "0")}`,
    visits: i === 6 ? 2 : i === 2 ? 1 : 0,
  })),
  regions: [],
  organizations: [],
};

function open(path: string) {
  render(
    <RouterProvider
      router={createMemoryRouter(routes, { initialEntries: [path] })}
    />,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  fieldSession.clear();
  session.clear();
});

describe("field app", () => {
  it("sends signed-out staff to the field sign-in page", async () => {
    open("/field/visits");
    expect(
      await screen.findByRole("heading", {
        name: "Sign in to log your visits",
      }),
    ).toBeInTheDocument();
  });

  it("keeps the field session apart from the Mailer session", async () => {
    vi.spyOn(fieldApi, "login").mockImplementation(async () =>
      fieldSession.set({ access: "field-access", refresh: "field-refresh" }),
    );
    vi.spyOn(fieldApi, "me").mockResolvedValue(me);
    vi.spyOn(fieldApi, "performance").mockResolvedValue(week);
    vi.spyOn(fieldApi, "followUps").mockResolvedValue([]);
    vi.spyOn(fieldApi, "visits").mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    open("/field/login");
    await userEvent.type(await screen.findByLabelText(/Username/), "ama");
    await userEvent.type(screen.getByLabelText(/Password/), "secret");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByRole("heading", { name: /Ama/ }),
    ).toBeInTheDocument();
    expect(
      await screen.findByLabelText("Visits on each of the last seven days"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("visits this week").previousSibling,
    ).toHaveTextContent("3");
    expect(screen.getByText("Nothing to follow up")).toBeInTheDocument();
    expect(session.get()).toBe("");
  });

  it("shows the approval message after sign-up", async () => {
    const signup = vi
      .spyOn(fieldApi, "signup")
      .mockResolvedValue({ detail: "A manager will review your account." });
    open("/field/signup");
    await userEvent.type(
      await screen.findByLabelText(/Full name/),
      "Yaw Mensah",
    );
    await userEvent.type(screen.getByLabelText(/Phone number/), "0245550101");
    await userEvent.type(screen.getByLabelText(/Email/), "yaw@example.com");
    await userEvent.type(screen.getByLabelText(/^Username/), "yaw");
    await userEvent.type(screen.getByLabelText(/^Password/), "long-phrase-9");
    await userEvent.type(
      screen.getByLabelText(/Repeat password/),
      "long-phrase-9",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    await waitFor(() =>
      expect(
        screen.getByText("A manager will review your account."),
      ).toBeInTheDocument(),
    );
    expect(signup).toHaveBeenCalledWith(
      expect.objectContaining({ username: "yaw", full_name: "Yaw Mensah" }),
    );
  });

  it("refuses mismatched passwords before sending anything", async () => {
    const signup = vi.spyOn(fieldApi, "signup");
    open("/field/signup");
    await userEvent.type(
      await screen.findByLabelText(/^Password/),
      "one-phrase-1",
    );
    await userEvent.type(
      screen.getByLabelText(/Repeat password/),
      "two-phrase-2",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );
    expect(
      await screen.findByText("The passwords do not match."),
    ).toBeInTheDocument();
    expect(signup).not.toHaveBeenCalled();
  });
});

describe("visit drafts", () => {
  it("are cleared when someone signs out", async () => {
    const data = new Map<string, string>([
      ["greenhaul_field_visit_draft_v1:3", "{}"],
      ["unrelated", "keep"],
    ]);
    vi.stubGlobal("localStorage", {
      get length() {
        return data.size;
      },
      key: (n: number) => [...data.keys()][n] ?? null,
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    });
    const { clearVisitDrafts } = await import("../field/api");
    clearVisitDrafts();
    vi.unstubAllGlobals();
    expect([...data.keys()]).toEqual(["unrelated"]);
  });
});

describe("team join requests", () => {
  it("lets staff ask to join a team they are not in", async () => {
    fieldSession.set({ access: "field-access", refresh: "field-refresh" });
    vi.spyOn(fieldApi, "me").mockResolvedValue({ ...me, teams: [] });
    vi.spyOn(fieldApi, "teams").mockResolvedValue([]);
    vi.spyOn(fieldApi, "joinRequests").mockResolvedValue([]);
    vi.spyOn(fieldApi, "teamDirectory").mockResolvedValue([
      { id: 1, name: "North", description: "Tamale schools", member_count: 2 },
    ]);
    const ask = vi.spyOn(fieldApi, "askToJoin").mockResolvedValue({
      id: 9,
      team: { id: 1, name: "North" },
      person: { id: 3, name: "Ama Owusu" },
      message: "I know the area",
      status: "pending",
      created_at: "2026-12-14T09:00:00Z",
      decided_at: null,
      decided_by: null,
      reason: "",
    });
    const user = userEvent.setup();
    open("/field/more");

    await user.click(
      await screen.findByRole("button", { name: /Ask to join a team/ }),
    );
    await user.click(await screen.findByRole("combobox", { name: /Team/ }));
    await user.click(await screen.findByRole("option", { name: /North/ }));
    await user.type(
      screen.getByRole("textbox", { name: /Note for the manager/ }),
      "I know the area",
    );
    await user.click(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => expect(ask).toHaveBeenCalledWith(1, "I know the area"));
    expect(
      await screen.findByText(/Waiting for a manager/),
    ).toBeInTheDocument();
  });
});

const academy: Organization = {
  id: 5,
  name: "Accra Academy",
  kind: "school",
  sector: "",
  region: "Greater Accra",
  town: "Accra",
  address: "",
  contact_name: "Mrs. Owusu",
  contact_role: "Head teacher",
  contact_phone: "",
  contact_email: "",
  created_at: "2026-12-01T09:00:00Z",
  updated_at: "2026-12-01T09:00:00Z",
  visit_count: 2,
  last_visit_at: "2026-12-10T09:00:00Z",
};

describe("logging a visit", () => {
  function start() {
    fieldSession.set({ access: "field-access", refresh: "field-refresh" });
    vi.spyOn(fieldApi, "me").mockResolvedValue(me);
    vi.spyOn(fieldApi, "teams").mockResolvedValue([]);
    vi.spyOn(fieldApi, "organizations").mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [academy],
    });
    vi.spyOn(fieldApi, "organization").mockResolvedValue({
      ...academy,
      id: 8,
      name: "Volta Foods",
    });
    return vi.spyOn(fieldApi, "createVisit").mockImplementation(
      async (input) =>
        ({
          id: 40,
          organization: academy,
          outcome: input.outcome,
          follow_up_on: input.follow_up_on,
        }) as unknown as Visit,
    );
  }

  it("takes a place, an outcome and a follow-up, then can be saved", async () => {
    const create = start();
    const user = userEvent.setup();
    open("/field/log");
    await user.click(
      await screen.findByRole("button", { name: /Accra Academy/ }),
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("radio", { name: "Follow-up" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Needs follow-up" }));
    await user.click(screen.getByRole("radio", { name: "Tomorrow" }));
    await user.click(screen.getByRole("button", { name: "Log visit" }));
    expect(
      await screen.findByRole("heading", { name: "Visit logged" }),
    ).toBeInTheDocument();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: 5,
        purpose: "follow_up",
        outcome: "needs_follow_up",
        follow_up_on: daysAgo(-1),
        met_name: "",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Log another visit" }));
    expect(await screen.findByLabelText("Find a place")).toHaveValue("");
  });

  it("adds tapped details to the report", async () => {
    const create = start();
    const user = userEvent.setup();
    open("/field/log");
    await user.click(
      await screen.findByRole("button", { name: /Accra Academy/ }),
    );
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: "Interested" }));
    await user.click(screen.getByRole("button", { name: "Add details" }));
    await user.click(screen.getByRole("button", { name: "I met Mrs. Owusu" }));
    await user.click(screen.getByRole("button", { name: "Left a brochure" }));
    expect(create).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Log visit" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({
          met_name: "Mrs. Owusu",
          met_role: "Head teacher",
          notes: "Left a brochure.",
        }),
      ),
    );
  });

  it("asks for the place before moving on", async () => {
    start();
    open("/field/log");
    await userEvent.click(await screen.findByRole("button", { name: "Next" }));
    expect(
      screen.getByText("Choose the place you visited."),
    ).toBeInTheDocument();
  });

  it("goes back to the step the server found a problem on", async () => {
    const create = start();
    create.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: { visited_at: ["The visit cannot be in the future."] },
      },
    });
    const user = userEvent.setup();
    open("/field/log?organization=8");
    expect(await screen.findByText("Volta Foods")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: "Interested" }));
    await user.click(screen.getByRole("button", { name: "Log visit" }));
    expect(await screen.findByLabelText("Time")).toBeInTheDocument();
    expect(
      screen.getAllByText(/The visit cannot be in the future/).length,
    ).toBeGreaterThan(0);
  });
});

describe("downloading reports", () => {
  function start(person: Me) {
    fieldSession.set({ access: "field-access", refresh: "field-refresh" });
    vi.spyOn(fieldApi, "me").mockResolvedValue(person);
    vi.spyOn(fieldApi, "teams").mockResolvedValue([]);
    vi.spyOn(fieldApi, "performance").mockResolvedValue(week);
    URL.createObjectURL = vi.fn(() => "blob:report");
    URL.revokeObjectURL = vi.fn();
    return vi
      .spyOn(fieldApi, "exportReport")
      .mockResolvedValue(new Blob(["x"], { type: "application/pdf" }));
  }

  it("gives managers everyone's visits", async () => {
    const exported = start({ ...me, is_manager: true });
    open("/field/export");
    await userEvent.click(
      await screen.findByRole("button", { name: /PDF report/ }),
    );
    expect(await screen.findByText("Your report is ready")).toBeInTheDocument();
    expect(exported).toHaveBeenCalledWith(
      "pdf",
      expect.objectContaining({ scope: "all" }),
    );
  });

  it("offers staff only their own visits and the teams they lead", async () => {
    start({
      ...me,
      teams: [
        { id: 1, name: "North", is_lead: false },
        { id: 2, name: "Kumasi", is_lead: true },
      ],
    });
    open("/field/export?scope=team:1");
    expect(
      await screen.findByRole("radio", { name: "Kumasi" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Only me" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "North" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "Everyone" })).toBeNull();
  });
});

describe("notifications", () => {
  const unsubscribe = vi.fn(async () => true);
  const made = {
    endpoint: "https://fcm.googleapis.com/x",
    toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x", keys: {} }),
    unsubscribe,
  };
  let current: typeof made | null = null;
  const store = new Map<string, string>();

  function phone(permission: string) {
    current = null;
    store.clear();
    unsubscribe.mockClear();
    const registration = {
      pushManager: {
        getSubscription: async () => current,
        subscribe: async () => (current = made),
      },
    };
    vi.stubGlobal("PushManager", class {});
    vi.stubGlobal("Notification", {
      permission,
      requestPermission: async () => permission,
    });
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    });
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistration: async () => registration,
        register: async () => registration,
        ready: Promise.resolve(registration),
      },
    });
    vi.spyOn(fieldApi, "pushSettings").mockResolvedValue({
      public_key: "AAAA",
    });
    vi.spyOn(fieldApi, "pushTest").mockResolvedValue({} as never);
    return vi.spyOn(fieldApi, "pushSubscribe").mockResolvedValue({} as never);
  }
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  it("turn on for one person and stop when someone else signs in", async () => {
    const subscribe = phone("granted");
    expect(await pushState(3)).toBe("off");
    expect(await turnOnPush(3)).toBe("on");
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(await pushState(3)).toBe("on");
    expect(await pushState(4)).toBe("off");
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("stop when the session ends without signing out", async () => {
    phone("granted");
    await turnOnPush(3);
    fieldSession.set({ access: "field-access", refresh: "field-refresh" });
    vi.spyOn(fieldApi, "me").mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { detail: "No access." } },
    });
    unsubscribe.mockClear();
    open("/field");
    await waitFor(() => expect(unsubscribe).toHaveBeenCalled());
  });

  it("are undone when the server refuses the phone", async () => {
    phone("granted").mockRejectedValue(new Error("down"));
    await expect(turnOnPush(3)).rejects.toThrow("down");
    expect(unsubscribe).toHaveBeenCalled();
  });

  it("explain when the phone blocks them", async () => {
    phone("denied");
    expect(await pushState(3)).toBe("blocked");
  });
});
