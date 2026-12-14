import axios from "axios";
import type { ApiError, ErrorKind } from "./types";

/**
 * Turns any failure into words a person can act on. Server text is shown only when it is
 * one of our own readable messages; framework, database and proxy text never reaches users.
 */

const TITLES: Record<ErrorKind, string> = {
  offline: "You're offline",
  unreachable: "We couldn't reach the server",
  timeout: "That took too long",
  session: "Please sign in again",
  permission: "You don't have access to this",
  missing: "We couldn't find that",
  conflict: "Someone changed this first",
  validation: "Some details need attention",
  limit: "Too many attempts",
  busy: "The service is busy",
  server: "Something went wrong on our side",
  unknown: "Something went wrong",
};

const ADVICE: Record<ErrorKind, string> = {
  offline:
    "Check your mobile data or Wi-Fi, then try again. Nothing you entered has been lost.",
  unreachable:
    "Check your internet connection and try again. If it keeps happening, the service may be down for a moment.",
  timeout:
    "The connection may be slow. Try again; your information has not been lost.",
  session: "For your security you were signed out. Sign in again to continue.",
  permission:
    "Your account can't do this. Ask an administrator if you need access.",
  missing:
    "It may have been removed, or the link may be out of date. Go back and try again.",
  conflict:
    "This record was changed somewhere else. Refresh to see the latest version, then try again.",
  validation: "Check the highlighted fields and try again.",
  limit: "Wait a moment before trying again.",
  busy: "The service is starting up or under heavy load. Wait a few seconds and try again.",
  server:
    "This wasn't caused by anything you did. Try again in a moment; if it keeps happening, contact support.",
  unknown: "Try again. If it keeps happening, refresh the page.",
};

/** Exact framework messages and the plain wording we show instead. */
const REWRITES: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  [
    /^No active account found with the given credentials\.?$/i,
    "That username and password don't match. Check them and try again.",
  ],
  [
    /^(Given token not valid.*|Token is invalid or expired|Authentication credentials were not provided\.?|Incorrect authentication credentials\.?|User not found|User is inactive)$/i,
    "Your session has ended. Please sign in again.",
  ],
  [
    /^This account cannot use the Mailer\.?$/i,
    "This account is for the field app. Sign in at /field instead.",
  ],
  [
    /^You do not have permission to perform this action\.?$/i,
    "Your account can't do this. Ask an administrator if you need access.",
  ],
  [/^Not found\.?$/i, "We couldn't find that. It may have been removed."],
  [
    /^Request was throttled\.(?: Expected available in (\d+) seconds?\.)?$/i,
    (m) =>
      m[1]
        ? `Too many attempts. Try again in ${formatWait(Number(m[1]))}.`
        : "Too many attempts. Wait a moment and try again.",
  ],
  [/^This field is required\.?$/i, "Please fill this in."],
  [/^This field may not be blank\.?$/i, "Please fill this in."],
  [/^This field may not be null\.?$/i, "Please fill this in."],
  [
    /^Ensure this field has no more than (\d+) characters\.?$/i,
    (m) => `Keep this under ${m[1]} characters.`,
  ],
  [
    /^Ensure this field has at least (\d+) characters\.?$/i,
    (m) => `Use at least ${m[1]} characters.`,
  ],
  [/^A valid integer is required\.?$/i, "Enter a whole number."],
  [/^A valid number is required\.?$/i, "Enter a number."],
  [/^Enter a valid email address\.?$/i, "Enter a valid email address."],
  [
    /^Ensure that there are no more than \d+ digits in total\.?$/i,
    "That number is too large.",
  ],
  [/^Datetime has wrong format.*$/i, "Enter a valid date and time."],
  [/^Date has wrong format.*$/i, "Enter a valid date."],
  [
    /^Invalid pk ".*" - object does not exist\.?$/i,
    "That item no longer exists. Refresh and choose again.",
  ],
  [/^"(.*)" is not a valid choice\.?$/i, "Choose one of the options."],
  [/^Expected a list of items.*$/i, "Choose at least one option."],
  [
    /^Incorrect type\. Expected pk value.*$/i,
    "Choose an option from the list.",
  ],
  [/^Not a valid string\.?$/i, "Enter text here."],
  [/^Must be a valid boolean\.?$/i, "Choose yes or no."],
];

/** Text that must never be shown: stack traces, SQL, HTML pages, code identifiers. */
const TECHNICAL =
  /<\s*(!doctype|html|body)|traceback|exception|error at \/|integrityerror|operationalerror|duplicate entry|sql|null value|object has no attribute|keyerror|typeerror|referenceerror|undefined is not|cannot read propert|status code \d{3}|network error|econn|token_not_valid|csrf/i;

function formatWait(seconds: number) {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

/** Reword a single server message, or return "" when it should not be shown. */
export function friendlyText(raw: unknown): string {
  if (Array.isArray(raw))
    return raw.map(friendlyText).filter(Boolean).join(" ");
  if (raw && typeof raw === "object") {
    return Object.values(raw).map(friendlyText).filter(Boolean)[0] ?? "";
  }
  const text = String(raw ?? "").trim();
  if (!text || text.length > 300 || TECHNICAL.test(text)) return "";
  for (const [pattern, replacement] of REWRITES) {
    const match = text.match(pattern);
    if (match)
      return typeof replacement === "string" ? replacement : replacement(match);
  }
  return text;
}

function kindFor(
  status: number | undefined,
  code: string | undefined,
): ErrorKind {
  if (status === undefined) {
    if (typeof navigator !== "undefined" && navigator.onLine === false)
      return "offline";
    return code === "ECONNABORTED" || code === "ETIMEDOUT"
      ? "timeout"
      : "unreachable";
  }
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "session";
  if (status === 403) return "permission";
  if (status === 404 || status === 410) return "missing";
  if (status === 409 || status === 412) return "conflict";
  if (status === 429) return "limit";
  if (status === 502 || status === 503 || status === 504) return "busy";
  if (status >= 500) return "server";
  return "unknown";
}

function build(
  kind: ErrorKind,
  message: string,
  fieldErrors: Record<string, string> = {},
  extra: Partial<ApiError> = {},
): ApiError {
  return {
    message: message || ADVICE[kind],
    fieldErrors,
    title: TITLES[kind],
    kind,
    ...extra,
  };
}

export function normalizeError(error: unknown): ApiError {
  if (!axios.isAxiosError(error)) {
    // Programming errors are logged for developers, never shown to people.
    if (error instanceof Error && import.meta.env.DEV) console.error(error);
    return build("unknown", "");
  }
  const status = error.response?.status;
  const kind = kindFor(status, error.code);
  const data: unknown = error.response?.data;
  const json =
    data && typeof data === "object" ? (data as Record<string, unknown>) : null;

  const fieldErrors: Record<string, string> = {};
  if (json && !Array.isArray(json)) {
    for (const [key, value] of Object.entries(json)) {
      if (
        [
          "detail",
          "non_field_errors",
          "code",
          "messages",
          "reference",
        ].includes(key)
      )
        continue;
      const text = friendlyText(value);
      if (text) fieldErrors[key] = text;
    }
  }

  const headline =
    (json &&
      (friendlyText(json.detail) ||
        friendlyText(json.non_field_errors) ||
        (Array.isArray(json) ? friendlyText(json) : ""))) ||
    Object.values(fieldErrors)[0] ||
    "";

  const reference =
    json && typeof json.reference === "string" ? json.reference : undefined;
  // Server faults keep our own advice; their detail is never specific enough to help.
  const message = kind === "server" || kind === "busy" ? "" : headline;
  return build(kind, message, fieldErrors, {
    statusCode: status,
    ...(reference ? { reference } : {}),
  });
}

export const errorAdvice = (kind: ErrorKind) => ADVICE[kind];
