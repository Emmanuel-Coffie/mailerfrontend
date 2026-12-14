import { describe, expect, it } from "vitest";
import { friendlyText, normalizeError } from "../api/errors";

const http = (status: number, data?: unknown, code?: string) => ({
  isAxiosError: true,
  code,
  response: status ? { status, data } : undefined,
});

describe("friendly errors", () => {
  it("rewords framework messages", () => {
    expect(
      normalizeError(
        http(401, {
          detail: "No active account found with the given credentials",
        }),
      ).message,
    ).toBe("That username and password don't match. Check them and try again.");
    expect(friendlyText(["This field is required."])).toBe(
      "Please fill this in.",
    );
    expect(
      normalizeError(
        http(429, {
          detail: "Request was throttled. Expected available in 75 seconds.",
        }),
      ).message,
    ).toBe("Too many attempts. Try again in 2 minutes.");
  });

  it("never shows server internals", () => {
    const html = normalizeError(
      http(500, "<!DOCTYPE html><title>Server Error</title>"),
    );
    expect(html.title).toBe("Something went wrong on our side");
    expect(html.message).not.toMatch(/html|server error/i);
    const leaked = normalizeError(
      http(400, {
        detail: "IntegrityError: Duplicate entry 'x' for key 'email'",
      }),
    );
    expect(leaked.message).toBe("Check the highlighted fields and try again.");
  });

  it("keeps the support reference for server faults", () => {
    const fault = normalizeError(
      http(500, {
        detail: "Something went wrong on our side.",
        reference: "AB12CD34EF",
      }),
    );
    expect(fault.reference).toBe("AB12CD34EF");
    expect(fault.kind).toBe("server");
  });

  it("explains timeouts, busy servers and missing records", () => {
    expect(normalizeError(http(0, undefined, "ECONNABORTED")).title).toBe(
      "That took too long",
    );
    expect(normalizeError(http(503)).title).toBe("The service is busy");
    expect(normalizeError(http(404, { detail: "Not found." })).message).toBe(
      "We couldn't find that. It may have been removed.",
    );
  });

  it("hides programming errors behind a calm message", () => {
    const parsed = normalizeError(
      new TypeError("Cannot read properties of undefined"),
    );
    expect(parsed.title).toBe("Something went wrong");
    expect(parsed.message).not.toMatch(/undefined/);
  });
});
