import { fieldApi } from "./api";

/** Why notifications are or are not available on this phone, for this person. */
export type PushState =
  | "on"
  | "off"
  | "blocked" // refused in the browser's own settings
  | "install" // iPhone: only works from the Home Screen icon
  | "unsupported"
  | "server"; // not set up on the server yet

const OWNER_KEY = "greenhaul_field_push_owner_v1";
const SCOPE = "/field";
let synced = 0;

const owner = {
  get() {
    try {
      return Number(window.localStorage.getItem(OWNER_KEY));
    } catch {
      return 0;
    }
  },
  set(id: number) {
    try {
      if (id) window.localStorage.setItem(OWNER_KEY, String(id));
      else window.localStorage.removeItem(OWNER_KEY);
    } catch {
      // Storage unavailable: the person can still turn notifications on.
    }
  },
};

function supported() {
  return (
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function needsInstall() {
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return apple && !window.matchMedia("(display-mode: standalone)").matches;
}

async function subscription() {
  const registration = await navigator.serviceWorker.getRegistration(SCOPE);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

function decodeKey(key: string) {
  const text = window.atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(text, (char) => char.charCodeAt(0));
}

/** Check this phone, and keep the server's record of it up to date. */
export async function pushState(me: number): Promise<PushState> {
  if (!supported()) return needsInstall() ? "install" : "unsupported";
  const { public_key } = await fieldApi.pushSettings();
  if (!public_key) return "server";
  if (Notification.permission === "denied") return "blocked";
  const current = await subscription();
  if (!current || Notification.permission !== "granted") return "off";
  if (owner.get() !== me) {
    // Someone else turned it on here, so their messages must stop.
    await current.unsubscribe();
    return "off";
  }
  if (synced !== me) {
    await fieldApi.pushSubscribe(current.toJSON());
    synced = me;
  }
  return "on";
}

/** Call straight from a tap: phones only show the permission question then. */
export async function turnOnPush(me: number): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  const { public_key } = await fieldApi.pushSettings();
  if (!public_key) return "server";
  await navigator.serviceWorker.register("/field-sw.js", { scope: SCOPE });
  const registration = await navigator.serviceWorker.ready;
  // Start clean, so an older key or another person's subscription is never reused.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const made = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeKey(public_key),
  });
  try {
    await fieldApi.pushSubscribe(made.toJSON());
  } catch (error) {
    await made.unsubscribe();
    throw error;
  }
  owner.set(me);
  synced = me;
  void fieldApi.pushTest().catch(() => undefined);
  return "on";
}

export async function turnOffPush(): Promise<PushState> {
  const current = await subscription();
  if (current) {
    await fieldApi.pushUnsubscribe(current.endpoint).catch(() => undefined);
    await current.unsubscribe();
  }
  owner.set(0);
  synced = 0;
  return "off";
}

/** On sign-out: this phone stops receiving, even without a connection to our server. */
export async function forgetPush() {
  owner.set(0);
  synced = 0;
  if (!supported()) return;
  try {
    await (await subscription())?.unsubscribe();
  } catch {
    // Signing out must never fail because of notifications.
  }
}
