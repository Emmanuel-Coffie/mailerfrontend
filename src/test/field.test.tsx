import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routes } from "../App";
import {
  fieldApi,
  fieldSession,
  type Me,
  type Performance,
} from "../field/api";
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
