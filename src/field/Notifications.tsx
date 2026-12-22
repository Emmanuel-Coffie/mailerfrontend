import { useEffect, useState } from "react";
import { Button, IconButton, Switch } from "@mui/material";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import NotificationsActiveOutlined from "@mui/icons-material/NotificationsActiveOutlined";
import { useMe } from "./auth";
import { normalizeError } from "./api";
import { pushState, turnOffPush, turnOnPush, type PushState } from "./push";
import { SWATCHES } from "./ui";
import { useNotice } from "../components/ui";

const DISMISSED_KEY = "greenhaul_field_push_card_v1";

function usePush() {
  const me = useMe();
  const notify = useNotice();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    pushState(me.id).then(
      (next) => live && setState(next),
      () => undefined, // Offline: leave notifications as they are.
    );
    return () => {
      live = false;
    };
  }, [me.id]);

  async function change(on: boolean) {
    setBusy(true);
    try {
      const next = on ? await turnOnPush(me.id) : await turnOffPush();
      setState(next);
      if (next === "on") notify("Notifications are on");
      if (next === "off" && !on) notify("Notifications are off");
    } catch (error) {
      const problem = normalizeError(error);
      notify(
        problem.statusCode
          ? problem.message
          : "Notifications could not be changed. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return { state, busy, change };
}

const HEARS = {
  manager: "Sign-ups, join requests, deals won and your follow-ups.",
  staff: "Follow-ups due today, team visits you’re on and team requests.",
};

const HELP: Partial<Record<PushState, string>> = {
  blocked:
    "Blocked on this phone. Allow notifications for this site in your browser settings, then come back.",
  install:
    "On iPhone, first add this app to your Home Screen: tap Share, then Add to Home Screen. Open it from there and turn this on.",
  unsupported: "This browser can’t show notifications. Try Chrome or Safari.",
  server: "Not set up yet. Ask your administrator to switch them on.",
};

/** An invitation on Home, until it is turned on or closed. */
export function NotificationCard() {
  const me = useMe();
  const { state, busy, change } = usePush();
  const [closed, setClosed] = useState(() => {
    try {
      return window.localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (closed || (state !== "off" && state !== "install")) return null;
  return (
    <section className="fv-invite" aria-label="Notifications">
      <span className="fv-invite-icon" aria-hidden>
        <NotificationsActiveOutlined />
      </span>
      <div>
        <strong>Never miss a follow-up</strong>
        <p>
          {state === "install"
            ? HELP.install
            : me.is_manager
              ? HEARS.manager
              : HEARS.staff}
        </p>
        {state === "off" && (
          <Button size="small" disabled={busy} onClick={() => change(true)}>
            {busy ? "Turning on…" : "Turn on notifications"}
          </Button>
        )}
      </div>
      <IconButton
        aria-label="Close"
        onClick={() => {
          setClosed(true);
          try {
            window.localStorage.setItem(DISMISSED_KEY, "1");
          } catch {
            // It will simply show again next time.
          }
        }}
      >
        <CloseOutlined fontSize="small" />
      </IconButton>
    </section>
  );
}

/** The permanent switch, on the Team tab. */
export function NotificationSetting() {
  const me = useMe();
  const { state, busy, change } = usePush();
  const help = state && HELP[state];
  const tone = SWATCHES[2];
  return (
    <div className="fv-setting">
      <span
        className="fv-tile-icon"
        style={{ background: tone.fill, color: tone.ink, margin: 0 }}
        aria-hidden
      >
        <NotificationsActiveOutlined />
      </span>
      <div>
        <label htmlFor="push-switch" className="fv-row-title">
          Notifications on this phone
        </label>
        <p className="fv-row-meta" id="push-help">
          {help || (me.is_manager ? HEARS.manager : HEARS.staff)}
        </p>
      </div>
      <Switch
        id="push-switch"
        checked={state === "on"}
        disabled={busy || !state || Boolean(help)}
        onChange={(_, on) => void change(on)}
        slotProps={{ input: { "aria-describedby": "push-help" } }}
      />
    </div>
  );
}
