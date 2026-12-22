import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Link as RouterLink,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Alert,
  Button,
  CircularProgress,
  InputAdornment,
  MenuItem,
  Rating,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import AddLocationAltOutlined from "@mui/icons-material/AddLocationAltOutlined";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import EventRepeatOutlined from "@mui/icons-material/EventRepeatOutlined";
import HandshakeOutlined from "@mui/icons-material/HandshakeOutlined";
import HighlightOffOutlined from "@mui/icons-material/HighlightOffOutlined";
import MyLocationOutlined from "@mui/icons-material/MyLocationOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import ThumbDownOutlined from "@mui/icons-material/ThumbDownOutlined";
import ThumbUpOutlined from "@mui/icons-material/ThumbUpOutlined";
import { useMe } from "../auth";
import {
  OUTCOMES,
  PURPOSES,
  daysAgo,
  fieldApi,
  formatDay,
  normalizeError,
  type Kind,
  type Organization,
  type Outcome,
  type Purpose,
  type Team,
  type Visit,
  type VisitInput,
  DRAFT_PREFIX,
} from "../api";
import { OrganizationDialog } from "./Places";
import {
  LoadError,
  OUTCOME_TONE,
  OutcomeTag,
  PersonDot,
  PlaceBadge,
  RowsSkeleton,
  Screen,
  kindTone,
} from "../ui";
import { useNotice } from "../../components/ui";

const STEPS = ["Where you went", "How it went", "Details"] as const;

const OUTCOME_ICON: Record<Outcome, ReactNode> = {
  interested: <ThumbUpOutlined />,
  needs_follow_up: <EventRepeatOutlined />,
  proposal_requested: <DescriptionOutlined />,
  deal_won: <HandshakeOutlined />,
  not_interested: <ThumbDownOutlined />,
  deal_lost: <HighlightOffOutlined />,
};

/** Things people report most, so a useful note takes one tap. */
const QUICK_NOTES = [
  "Asked for a quotation.",
  "Decision maker was away.",
  "Left a brochure.",
  "Has a contractor already.",
  "Asked us to come back later.",
];

const FOLLOW_UPS = [
  { days: 1, label: "Tomorrow" },
  { days: 3, label: "In 3 days" },
  { days: 7, label: "In a week" },
  { days: 14, label: "In 2 weeks" },
];

/** Which step a problem belongs to, so the form can open it. */
const STEP_OF: Record<string, number> = {
  organization: 0,
  visited_at: 0,
  mode: 0,
  team: 0,
  participants: 0,
  purpose: 1,
  outcome: 1,
};

function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="fv-step" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`}>{title}</h2>
      {children}
    </section>
  );
}

function Problem({ children }: { children?: string }) {
  return children ? (
    <p className="fv-problem" role="alert">
      {children}
    </p>
  ) : null;
}

/** A tappable option backed by a real radio button or checkbox. */
function Choice({
  type = "radio",
  name,
  checked,
  onPick,
  tone,
  className = "",
  children,
}: {
  type?: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onPick: () => void;
  tone?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label
      className={`fv-choice ${className}`}
      style={tone ? ({ "--tone": tone } as React.CSSProperties) : undefined}
    >
      <input type={type} name={name} checked={checked} onChange={onPick} />
      {children}
    </label>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

interface FormState {
  organization:
    | ({ id: number; name: string; town: string; kind: Kind } & Partial<
        Pick<Organization, "visit_count" | "contact_name" | "contact_role">
      >)
    | null;
  visited_at: string;
  mode: "solo" | "team";
  team: number | null;
  participants: number[];
  purpose: Purpose | "";
  outcome: Outcome | "";
  interest: number | null;
  met_name: string;
  met_role: string;
  notes: string;
  next_step: string;
  follow_up_on: string;
  deal_value: string;
  location: { latitude: string; longitude: string; accuracy: number } | null;
  reason: string;
}

function localInputValue(date: Date) {
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return shifted.toISOString().slice(0, 16);
}

function blank(): FormState {
  return {
    organization: null,
    visited_at: localInputValue(new Date()),
    mode: "solo",
    team: null,
    participants: [],
    purpose: "",
    outcome: "",
    interest: null,
    met_name: "",
    met_role: "",
    notes: "",
    next_step: "",
    follow_up_on: "",
    deal_value: "",
    location: null,
    reason: "",
  };
}

function fromVisit(visit: Visit): FormState {
  return {
    organization: visit.organization,
    visited_at: localInputValue(new Date(visit.visited_at)),
    mode: visit.mode,
    team: visit.team?.id ?? null,
    participants: visit.participants.map((p) => p.id),
    purpose: visit.purpose,
    outcome: visit.outcome,
    interest: visit.interest,
    met_name: visit.met_name,
    met_role: visit.met_role,
    notes: visit.notes,
    next_step: visit.next_step,
    follow_up_on: visit.follow_up_on ?? "",
    deal_value: visit.deal_value ?? "",
    location:
      visit.latitude && visit.longitude
        ? {
            latitude: visit.latitude,
            longitude: visit.longitude,
            accuracy: visit.location_accuracy ?? 0,
          }
        : null,
    reason: "",
  };
}

/** Opening the form is not a report yet; only keep something worth coming back to. */
function worthKeeping(form: FormState) {
  return Boolean(
    form.organization ||
    form.outcome ||
    form.notes.trim() ||
    form.met_name.trim() ||
    form.next_step.trim(),
  );
}

function readDraft(key: string): FormState | null {
  try {
    const raw = window.localStorage.getItem(key);
    const draft = raw ? { ...blank(), ...JSON.parse(raw) } : null;
    return draft && worthKeeping(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function VisitForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const me = useMe();
  const DRAFT_KEY = DRAFT_PREFIX + me.id;
  const navigate = useNavigate();
  const notify = useNotice();
  const [params] = useSearchParams();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [loadError, setLoadError] = useState("");
  const [form, setForm] = useState<FormState>(() =>
    editing ? blank() : (readDraft(DRAFT_KEY) ?? blank()),
  );
  const [restored, setRestored] = useState(
    () => !editing && readDraft(DRAFT_KEY) !== null,
  );
  const [step, setStep] = useState(0);
  const [waiting, setWaiting] = useState<Organization | null>(null);
  const [saved, setSaved] = useState<Visit | null>(null);
  const [anotherDay, setAnotherDay] = useState(false);
  const [pickDate, setPickDate] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [options, setOptions] = useState<Organization[]>([]);
  const [search, setSearch] = useState("");
  const [newPlace, setNewPlace] = useState<string | null>(null);

  useEffect(() => {
    fieldApi.teams().then(setTeams, () => setTeams([]));
  }, []);

  useEffect(() => {
    if (!id) return;
    fieldApi.visit(id).then(
      (loaded) => {
        setVisit(loaded);
        setForm(fromVisit(loaded));
      },
      (err) => setLoadError(normalizeError(err).message),
    );
  }, [id]);

  useEffect(() => {
    const preset = params.get("organization");
    if (editing || !preset) return;
    fieldApi.organization(preset).then(
      (org) => {
        // Never move an unfinished report's notes onto a different place.
        const draft = readDraft(DRAFT_KEY)?.organization;
        if (draft && draft.id !== org.id) setWaiting(org);
        else choosePlace(org);
      },
      () => undefined,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, params]);

  // Keep an unsent report on the phone so a dropped connection loses nothing.
  useEffect(() => {
    if (editing) return;
    try {
      if (worthKeeping(form))
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
      else window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Storage full or unavailable: the form still works.
    }
  }, [editing, form, DRAFT_KEY]);

  useEffect(() => {
    const term = search.trim();
    const timer = window.setTimeout(() => {
      fieldApi
        .organizations(term ? { search: term } : { ordering: "-last_visit_at" })
        .then(
          (page) => setOptions(page.results),
          () => setOptions([]),
        );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const myTeams = useMemo(
    () =>
      me.is_manager
        ? teams
        : teams.filter((t) => t.members.some((m) => m.id === me.id)),
    [teams, me],
  );
  const team = teams.find((t) => t.id === form.team);
  const needsReason =
    editing &&
    visit !== null &&
    !(
      visit.author.id === me.id &&
      Date.now() - new Date(visit.created_at).getTime() < DAY_MS
    );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  function choosePlace(org: Organization) {
    setForm((f) => ({
      ...f,
      organization: org,
      // A sensible first guess that stays visible and easy to change.
      purpose:
        f.purpose && f.organization?.id === org.id
          ? f.purpose
          : org.visit_count
            ? "follow_up"
            : "first_visit",
    }));
    setErrors((e) => ({ ...e, organization: "" }));
    setSearch("");
  }

  function go(next: number) {
    setStep(next);
    window.requestAnimationFrame(() => top.current?.focus());
  }

  function startOver(place: Organization | null = null) {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Nothing was stored.
    }
    setForm(blank());
    setErrors({});
    setError("");
    setSaved(null);
    setRestored(false);
    setWaiting(null);
    setAnotherDay(false);
    setPickDate(false);
    go(0);
    if (place) choosePlace(place);
  }

  function chooseMode(mode: "solo" | "team" | null) {
    if (!mode) return;
    const onlyTeam = myTeams.length === 1 ? myTeams[0]!.id : null;
    setForm((f) => ({
      ...f,
      mode,
      team: mode === "team" ? (f.team ?? onlyTeam) : null,
      participants: [],
    }));
  }

  function toggleParticipant(userId: number) {
    setForm((f) => ({
      ...f,
      participants: f.participants.includes(userId)
        ? f.participants.filter((p) => p !== userId)
        : [...f.participants, userId],
    }));
  }

  function locate() {
    if (!navigator.geolocation) {
      setError("This phone cannot share its location.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        set("location", {
          latitude: position.coords.latitude.toFixed(6),
          longitude: position.coords.longitude.toFixed(6),
          accuracy: Math.round(position.coords.accuracy),
        });
      },
      () => {
        setLocating(false);
        setError(
          "Location was not shared. Allow location for this site in your browser settings, or skip it.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function problems() {
    const next: Record<string, string> = {};
    if (!form.organization) next.organization = "Choose the place you visited.";
    if (!form.visited_at) next.visited_at = "Choose when you went.";
    if (form.mode === "team" && !form.team) next.team = "Choose the team.";
    if (!form.purpose) next.purpose = "Choose why you went.";
    if (!form.outcome) next.outcome = "Choose how it went.";
    if (needsReason && form.reason.trim().length < 5)
      next.reason = "Explain why you are changing this report.";
    return next;
  }

  /** Show what is missing and open the step it is on. */
  function show(found: Record<string, string>) {
    setErrors(found);
    const steps = Object.keys(found).map((key) => STEP_OF[key] ?? 2);
    if (!editing && steps.length) go(Math.min(...steps));
  }

  function next() {
    const here = Object.fromEntries(
      Object.entries(problems()).filter(([key]) => STEP_OF[key] === step),
    );
    setErrors(here);
    if (!Object.keys(here).length) go(step + 1);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const missing = problems();
    if (Object.keys(missing).length) {
      show(missing);
      return;
    }
    const input: VisitInput = {
      organization: form.organization!.id,
      visited_at: new Date(form.visited_at).toISOString(),
      mode: form.mode,
      team: form.mode === "team" ? form.team : null,
      participants: form.participants,
      purpose: form.purpose as Purpose,
      outcome: form.outcome as Outcome,
      interest: form.interest,
      met_name: form.met_name.trim(),
      met_role: form.met_role.trim(),
      notes: form.notes.trim(),
      next_step: form.next_step.trim(),
      follow_up_on: form.follow_up_on || null,
      deal_value: form.deal_value ? form.deal_value : null,
      latitude: form.location?.latitude ?? null,
      longitude: form.location?.longitude ?? null,
      location_accuracy: form.location?.accuracy ?? null,
      ...(needsReason ? { reason: form.reason.trim() } : {}),
    };
    setBusy(true);
    try {
      if (editing) {
        const updated = await fieldApi.updateVisit(visit!.id, input);
        notify("Visit updated");
        navigate(`/field/visits/${updated.id}`, { replace: true });
        return;
      }
      const created = await fieldApi.createVisit(input);
      try {
        window.localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Nothing was stored.
      }
      setSaved(created);
      go(0);
    } catch (err) {
      const problem = normalizeError(err);
      show(problem.fieldErrors);
      setError(
        problem.statusCode
          ? problem.message
          : editing
            ? problem.message
            : "No connection. Your report is saved on this phone, so send it again when you have signal.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loadError)
    return (
      <Screen title="Edit visit" back="/field/visits">
        <LoadError error={loadError} retry={() => window.location.reload()} />
      </Screen>
    );
  if (editing && !visit)
    return (
      <Screen title="Edit visit" back="/field/visits">
        <RowsSkeleton />
      </Screen>
    );

  if (saved)
    return (
      <Screen title="Visit logged">
        <div className="fv-done" ref={top} tabIndex={-1} role="status">
          <span className="fv-done-mark" aria-hidden>
            <CheckOutlined />
          </span>
          <p className="fv-done-title">{saved.organization.name}</p>
          <OutcomeTag outcome={saved.outcome} />
          <p className="fv-row-meta">
            {saved.follow_up_on
              ? `Your follow-up on ${formatDay(saved.follow_up_on)} is on your home screen.`
              : "Your report is in."}
          </p>
        </div>
        <div className="fv-form" style={{ marginTop: 16 }}>
          <Button size="large" onClick={() => startOver()}>
            Log another visit
          </Button>
          <Button
            variant="outlined"
            component={RouterLink}
            to={`/field/visits/${saved.id}`}
          >
            See the report
          </Button>
          <Button variant="text" component={RouterLink} to="/field">
            Back to home
          </Button>
        </div>
      </Screen>
    );

  const place = form.organization;
  const day = form.visited_at.slice(0, 10);
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  const otherDay = anotherDay || (day !== today && day !== yesterday);
  const setDay = (value: string) =>
    set("visited_at", `${value}T${form.visited_at.slice(11) || "12:00"}`);
  const talksMoney =
    form.outcome === "deal_won" ||
    form.outcome === "proposal_requested" ||
    Boolean(form.deal_value);
  const needsDate =
    form.outcome === "needs_follow_up" || form.outcome === "proposal_requested";
  const ahead = (days: number) => daysAgo(-days);
  const presetDate = FOLLOW_UPS.some(
    (f) => ahead(f.days) === form.follow_up_on,
  );

  const placePart = (
    <Step n={0} title="Which place?">
      {place ? (
        <div
          className="fv-picked"
          style={{ background: kindTone(place.kind).fill }}
        >
          <PlaceBadge kind={place.kind} size={44} />
          <span style={{ minWidth: 0 }}>
            <span className="fv-row-title">{place.name}</span>
            <span className="fv-row-meta" style={{ display: "block" }}>
              {place.town}
            </span>
          </span>
          <Button variant="text" onClick={() => set("organization", null)}>
            Change
          </Button>
        </div>
      ) : (
        <>
          <TextField
            label="Find a place"
            placeholder="Company, school, hospital…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            error={Boolean(errors.organization)}
            helperText={errors.organization}
            slotProps={{
              htmlInput: { autoComplete: "off", enterKeyHint: "search" },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchOutlined />
                  </InputAdornment>
                ),
              },
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
          <div>
            <span className="fv-field-label">
              {search.trim() ? "Matching places" : "Visited lately"}
            </span>
            <div className="fv-pick-list">
              {options.slice(0, 6).map((org) => (
                <button
                  key={org.id}
                  type="button"
                  className="fv-pick"
                  onClick={() => choosePlace(org)}
                >
                  <PlaceBadge kind={org.kind} size={38} />
                  <span style={{ minWidth: 0 }}>
                    <span className="fv-row-title">{org.name}</span>
                    <span className="fv-row-meta" style={{ display: "block" }}>
                      {org.town}, {org.region}
                    </span>
                  </span>
                </button>
              ))}
              <button
                type="button"
                className="fv-pick fv-pick-new"
                onClick={() => setNewPlace(search.trim())}
              >
                <span className="fv-pick-plus" aria-hidden>
                  <AddLocationAltOutlined />
                </span>
                <span className="fv-row-title">
                  {search.trim()
                    ? `Add “${search.trim()}” as a new place`
                    : "Add a new place"}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </Step>
  );

  const whenPart = (
    <Step n={1} title="When and who?">
      <fieldset className="fv-group">
        <legend className="fv-field-label">When did you go?</legend>
        <div className="fv-choices">
          <Choice
            name="day"
            checked={!otherDay && day === today}
            onPick={() => {
              setAnotherDay(false);
              setDay(today);
            }}
          >
            Today
          </Choice>
          <Choice
            name="day"
            checked={!otherDay && day === yesterday}
            onPick={() => {
              setAnotherDay(false);
              setDay(yesterday);
            }}
          >
            Yesterday
          </Choice>
          <Choice
            name="day"
            checked={otherDay}
            onPick={() => setAnotherDay(true)}
          >
            Another day
          </Choice>
        </div>
      </fieldset>
      <div className={otherDay ? "fv-two" : undefined}>
        {otherDay && (
          <TextField
            type="date"
            label="Date"
            value={day}
            onChange={(e) => setDay(e.target.value || today)}
            slotProps={{
              inputLabel: { shrink: true },
              htmlInput: { max: today },
            }}
          />
        )}
        <TextField
          type="time"
          label="Time"
          fullWidth
          value={form.visited_at.slice(11)}
          onChange={(e) =>
            set("visited_at", `${day}T${e.target.value || "12:00"}`)
          }
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </div>
      <Problem>{errors.visited_at}</Problem>

      <div>
        <span className="fv-field-label" id="mode-label">
          Who went?
        </span>
        <ToggleButtonGroup
          exclusive
          fullWidth
          value={form.mode}
          onChange={(_, value) => chooseMode(value)}
          aria-labelledby="mode-label"
        >
          <ToggleButton value="solo">Just me</ToggleButton>
          <ToggleButton value="team" disabled={myTeams.length === 0}>
            With my team
          </ToggleButton>
        </ToggleButtonGroup>
        {myTeams.length === 0 && (
          <p className="fv-row-meta">
            Team visits open once a manager adds you to a team.
          </p>
        )}
      </div>
      {form.mode === "team" && myTeams.length > 1 && (
        <TextField
          select
          label="Team"
          value={form.team ?? ""}
          onChange={(e) => {
            set("team", Number(e.target.value));
            set("participants", []);
          }}
          error={Boolean(errors.team)}
          helperText={errors.team}
        >
          {myTeams.map((t) => (
            <MenuItem key={t.id} value={t.id}>
              {t.name}
            </MenuItem>
          ))}
        </TextField>
      )}
      {form.mode === "team" && team && (
        <fieldset className="fv-group">
          <legend className="fv-field-label">
            Who was with you? Everyone ticked gets credit.
          </legend>
          <div className="fv-choices">
            {team.members
              .filter((m) => m.id !== (visit?.author.id ?? me.id))
              .map((m) => (
                <Choice
                  key={m.id}
                  type="checkbox"
                  name="participants"
                  className="fv-choice-person"
                  checked={form.participants.includes(m.id)}
                  onPick={() => toggleParticipant(m.id)}
                >
                  <PersonDot name={m.name} size={28} />
                  {m.name}
                </Choice>
              ))}
          </div>
          <Problem>{errors.participants}</Problem>
        </fieldset>
      )}
    </Step>
  );

  const followUpPart = (
    <fieldset className="fv-group">
      <legend className="fv-field-label">When will you follow up?</legend>
      <div className="fv-choices">
        {FOLLOW_UPS.map((f) => (
          <Choice
            key={f.days}
            name="follow-up"
            checked={!pickDate && form.follow_up_on === ahead(f.days)}
            onPick={() => {
              setPickDate(false);
              set("follow_up_on", ahead(f.days));
            }}
          >
            {f.label}
          </Choice>
        ))}
        <Choice
          name="follow-up"
          checked={pickDate || Boolean(form.follow_up_on && !presetDate)}
          onPick={() => setPickDate(true)}
        >
          Pick a date
        </Choice>
      </div>
      {(pickDate || (form.follow_up_on && !presetDate)) && (
        <TextField
          type="date"
          label="Follow up on"
          fullWidth
          sx={{ mt: 1.5 }}
          value={form.follow_up_on}
          onChange={(e) => set("follow_up_on", e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      )}
      {form.follow_up_on && (
        <p className="fv-row-meta fv-inline">
          Follow-up set for {formatDay(form.follow_up_on)}.
          <button
            type="button"
            className="fv-link-button"
            onClick={() => {
              setPickDate(false);
              set("follow_up_on", "");
            }}
          >
            Remove
          </button>
        </p>
      )}
      <Problem>{errors.follow_up_on}</Problem>
    </fieldset>
  );

  const howPart = (
    <Step n={2} title="How did it go?">
      <fieldset className="fv-group">
        <legend className="fv-hidden">How did it go?</legend>
        <div className="fv-outcomes">
          {(Object.keys(OUTCOMES) as Outcome[]).map((key) => (
            <Choice
              key={key}
              name="outcome"
              className="fv-choice-outcome"
              tone={OUTCOME_TONE[key]}
              checked={form.outcome === key}
              onPick={() => set("outcome", key)}
            >
              <span aria-hidden>{OUTCOME_ICON[key]}</span>
              {OUTCOMES[key]}
            </Choice>
          ))}
        </div>
        <Problem>{errors.outcome}</Problem>
      </fieldset>
      {talksMoney && (
        <TextField
          label={
            form.outcome === "deal_won"
              ? "Deal value"
              : "Possible deal value (optional)"
          }
          value={form.deal_value}
          onChange={(e) =>
            set("deal_value", e.target.value.replace(/[^0-9.]/g, ""))
          }
          error={Boolean(errors.deal_value)}
          helperText={errors.deal_value}
          slotProps={{
            htmlInput: { inputMode: "decimal" },
            input: {
              startAdornment: (
                <InputAdornment position="start">GHS</InputAdornment>
              ),
            },
          }}
        />
      )}
      {needsDate && followUpPart}
      <fieldset className="fv-group">
        <legend className="fv-field-label">Why did you go?</legend>
        <div className="fv-choices">
          {(Object.keys(PURPOSES) as Purpose[]).map((key) => (
            <Choice
              key={key}
              name="purpose"
              checked={form.purpose === key}
              onPick={() => set("purpose", key)}
            >
              {PURPOSES[key]}
            </Choice>
          ))}
        </div>
        <Problem>{errors.purpose}</Problem>
      </fieldset>
    </Step>
  );

  const contact = place?.contact_name;
  const detailsPart = (
    <Step n={3} title={editing ? "Details" : "Anything to remember?"}>
      {contact && !form.met_name && (
        <div className="fv-choices">
          <button
            type="button"
            className="fv-quick"
            onClick={() => {
              set("met_name", contact);
              set("met_role", place?.contact_role ?? "");
            }}
          >
            I met {contact}
          </button>
        </div>
      )}
      <TextField
        label="Who you met"
        value={form.met_name}
        onChange={(e) => set("met_name", e.target.value)}
        error={Boolean(errors.met_name)}
        helperText={errors.met_name}
      />
      {form.met_name && (
        <TextField
          label="Their role"
          placeholder="For example, procurement officer"
          value={form.met_role}
          onChange={(e) => set("met_role", e.target.value)}
          error={Boolean(errors.met_role)}
          helperText={errors.met_role}
        />
      )}
      <div>
        <TextField
          label="Notes"
          multiline
          fullWidth
          minRows={3}
          value={form.notes}
          onChange={(e) => set("notes", e.target.value)}
          error={Boolean(errors.notes)}
          helperText={errors.notes}
          slotProps={{ htmlInput: { maxLength: 4000 } }}
        />
        <div className="fv-choices" style={{ marginTop: 10 }}>
          {QUICK_NOTES.filter((note) => !form.notes.includes(note)).map(
            (note) => (
              <button
                key={note}
                type="button"
                className="fv-quick"
                onClick={() =>
                  set("notes", `${form.notes.trimEnd()} ${note}`.trim())
                }
              >
                {note.replace(/\.$/, "")}
              </button>
            ),
          )}
        </div>
      </div>
      <div>
        <span className="fv-field-label" id="interest-label">
          Their interest
        </span>
        <Rating
          value={form.interest}
          onChange={(_, value) => set("interest", value)}
          size="large"
          aria-labelledby="interest-label"
          getLabelText={(value) => `${value} out of 5`}
        />
      </div>
      <TextField
        label="Next step"
        placeholder="For example, send the quotation"
        value={form.next_step}
        onChange={(e) => set("next_step", e.target.value)}
        error={Boolean(errors.next_step)}
        helperText={errors.next_step}
        slotProps={{ htmlInput: { maxLength: 300 } }}
      />
      {!needsDate && followUpPart}
      {form.location ? (
        <Alert
          severity="success"
          action={
            <button
              type="button"
              className="fv-link-button"
              onClick={() => set("location", null)}
            >
              Remove
            </button>
          }
        >
          Location added (within about {form.location.accuracy} m)
        </Alert>
      ) : (
        <Button
          variant="outlined"
          fullWidth
          onClick={locate}
          disabled={locating}
          startIcon={
            locating ? <CircularProgress size={18} /> : <MyLocationOutlined />
          }
        >
          {locating ? "Finding you…" : "Add my location"}
        </Button>
      )}
    </Step>
  );

  return (
    <Screen
      title={editing ? "Edit visit" : "Log a visit"}
      back={editing ? `/field/visits/${id}` : "/field"}
      action={
        !editing && worthKeeping(form) ? (
          <Button variant="text" onClick={() => startOver(waiting)}>
            Start over
          </Button>
        ) : undefined
      }
    >
      <form className="fv-form" onSubmit={submit} noValidate>
        {!editing && (
          <div
            className="fv-progress"
            ref={top}
            tabIndex={-1}
            aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
          >
            {STEPS.map((label, n) => (
              <button
                key={label}
                type="button"
                className={n < step ? "past" : n === step ? "here" : ""}
                aria-current={n === step ? "step" : undefined}
                disabled={n > step}
                onClick={() => go(n)}
              >
                <span aria-hidden>
                  {n < step ? <CheckOutlined fontSize="inherit" /> : n + 1}
                </span>
                {label}
              </button>
            ))}
          </div>
        )}
        {waiting && place ? (
          <Alert severity="warning">
            You have an unfinished report for {place.name}. Send it first, or
            tap Start over to report on {waiting.name}.
          </Alert>
        ) : (
          restored &&
          !editing && (
            <Alert severity="info">
              We kept the report you started earlier.
            </Alert>
          )
        )}
        {error && <Alert severity="error">{error}</Alert>}

        {(editing || step === 0) && placePart}
        {(editing || step === 0) && whenPart}
        {(editing || step === 1) && howPart}
        {(editing || step === 2) && detailsPart}

        {needsReason && (
          <TextField
            label="Why are you changing this report?"
            required
            value={form.reason}
            onChange={(e) => set("reason", e.target.value)}
            error={Boolean(errors.reason)}
            helperText={errors.reason || "Saved in the visit history."}
          />
        )}

        <div className="fv-sticky fv-actions">
          {!editing && step === 1 && form.outcome && form.purpose && (
            <Button
              key="details"
              variant="outlined"
              size="large"
              onClick={next}
              disabled={busy}
            >
              Add details
            </Button>
          )}
          {!editing &&
          (step === 0 || (step === 1 && !(form.outcome && form.purpose))) ? (
            <Button key="next" size="large" onClick={next}>
              Next
            </Button>
          ) : (
            <Button key="save" type="submit" size="large" disabled={busy}>
              {busy ? "Saving…" : editing ? "Save changes" : "Log visit"}
            </Button>
          )}
        </div>
      </form>

      {newPlace !== null && (
        <OrganizationDialog
          initialName={newPlace}
          onClose={() => setNewPlace(null)}
          onSaved={(org) => {
            setNewPlace(null);
            choosePlace(org);
          }}
        />
      )}
    </Screen>
  );
}
