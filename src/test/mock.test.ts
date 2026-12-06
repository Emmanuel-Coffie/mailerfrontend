import { AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { expect, it } from "vitest";
import { mockAdapter } from "../api/mock";
import type { CampaignRecipient, PaginatedResponse } from "../api/types";

async function recipients(engagement?: string) {
  const config = {
    url: "/api/email/campaigns/1/recipients/",
    method: "get",
    params: engagement ? { engagement } : {},
    headers: new AxiosHeaders(),
  } as InternalAxiosRequestConfig;
  const response = await mockAdapter(config);
  return (response.data as PaginatedResponse<CampaignRecipient>).results;
}

it("filters campaign recipients by engagement in demo mode", async () => {
  const all = await recipients();
  const opened = await recipients("opened");
  expect(all.every((r) => "unsubscribed_at" in r)).toBe(true);
  expect(opened.length).toBe(all.filter((r) => r.opened_at).length);
  expect(opened.every((r) => r.opened_at)).toBe(true);
  expect(await recipients("unsubscribed")).toEqual(
    all.filter((r) => r.unsubscribed_at),
  );
  expect(all.every((r) => "replied_at" in r)).toBe(true);
  expect(await recipients("replied")).toEqual(all.filter((r) => r.replied_at));
});

it("serves an empty reply list in demo mode", async () => {
  const response = await mockAdapter({
    url: "/api/email/campaigns/1/replies/",
    method: "get",
    headers: new AxiosHeaders(),
  } as InternalAxiosRequestConfig);
  expect(response.data).toMatchObject({ count: 0, results: [] });
});
