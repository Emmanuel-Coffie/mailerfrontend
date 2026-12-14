import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Alert,
  Autocomplete,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Rating,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import MyLocationOutlined from "@mui/icons-material/MyLocationOutlined";
import { useMe } from "../auth";
import {
  OUTCOMES,
  PURPOSES,
  fieldApi,
  normalizeError,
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
  PlaceBadge,
  RowsSkeleton,
  Screen,
} from "../ui";

/** One numbered part of the form. */
function Step({
  n,
  title,
  children,
}: {
  n: number;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="fv-step" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`}>
        <span className="fv-step-num" aria-hidden>
          {n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}
import { useNotice } from "../../components/ui";

const DAY_MS = 24 * 60 * 60 * 1000;

interface FormState {
  organization: { id: number; name: string; town: string } | null;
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

function readDraft(key: string): FormState | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...blank(), ...JSON.parse(raw) } : null;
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
  const [restored] = useState(() => !editing && readDraft(DRAFT_KEY) !== null);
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
      (org) => setForm((f) => ({ ...f, organization: org })),
      () => undefined,
    );
  }, [editing, params]);

  // Keep an unsent report on the phone so a dropped connection loses nothing.
  useEffect(() => {
    if (editing) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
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

  function validate() {
    const next: Record<string, string> = {};
    if (!form.organization) next.organization = "Choose the place you visited.";
    if (!form.purpose) next.purpose = "Choose why you went.";
    if (!form.outcome) next.outcome = "Choose how it went.";
    if (form.mode === "team" && !form.team) next.team = "Choose the team.";
    if (needsReason && form.reason.trim().length < 5)
      next.reason = "Explain why you are changing this report.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!validate()) return;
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
      const saved = editing
        ? await fieldApi.updateVisit(visit!.id, input)
        : await fieldApi.createVisit(input);
      if (!editing) window.localStorage.removeItem(DRAFT_KEY);
      notify(editing ? "Visit updated" : "Visit logged");
      navigate(`/field/visits/${saved.id}`, { replace: true });
    } catch (err) {
      const problem = normalizeError(err);
      setErrors(problem.fieldErrors);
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

  const chipGroup = <T extends string>(
    name: "purpose" | "outcome",
    labels: Record<T, string>,
    value: string,
  ) => (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="fv-field-label">
        {name === "purpose" ? "Why did you go?" : "How did it go?"}
      </legend>
      <div className="fv-chips" role="radiogroup">
        {(Object.keys(labels) as T[]).map((key) => (
          <Chip
            key={key}
            label={labels[key]}
            role="radio"
            aria-checked={value === key}
            variant={value === key ? "filled" : "outlined"}
            className={value === key ? "fv-chip-selected" : undefined}
            style={
              name === "outcome"
                ? value === key
                  ? {
                      background: OUTCOME_TONE[key as Outcome],
                      borderColor: OUTCOME_TONE[key as Outcome],
                    }
                  : { color: OUTCOME_TONE[key as Outcome] }
                : undefined
            }
            onClick={() => set(name, key as never)}
          />
        ))}
      </div>
      {errors[name] && (
        <p className="fv-overdue" style={{ fontSize: 13, margin: "6px 0 0" }}>
          {errors[name]}
        </p>
      )}
    </fieldset>
  );

  return (
    <Screen
      title={editing ? "Edit visit" : "Log a visit"}
      back={editing ? `/field/visits/${id}` : "/field"}
      action={
        !editing && restored ? (
          <Button
            variant="text"
            onClick={() => {
              window.localStorage.removeItem(DRAFT_KEY);
              setForm(blank());
            }}
          >
            Clear
          </Button>
        ) : undefined
      }
    >
      <form className="fv-form" onSubmit={submit} noValidate>
        {restored && !editing && (
          <Alert severity="info">We kept the report you started earlier.</Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}

        <Step n={1} title="Where and when">
          <Autocomplete
            options={options}
            value={(form.organization as Organization | null) ?? null}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            getOptionLabel={(o) => o.name}
            filterOptions={(x) => x}
            onInputChange={(_, value) => setSearch(value)}
            onChange={(_, value) => set("organization", value)}
            noOptionsText={
              search.trim() ? (
                <Button
                  variant="text"
                  onMouseDown={() => setNewPlace(search.trim())}
                >
                  Add “{search.trim()}” as a new place
                </Button>
              ) : (
                "Type a name to search"
              )
            }
            renderOption={(props, option) => (
              <li {...props} key={option.id}>
                <PlaceBadge kind={option.kind} size={34} />
                <div style={{ marginLeft: 12, minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>{option.name}</div>
                  <div className="fv-row-meta">
                    {option.town}, {option.region}
                    {option.visit_count ? `, ${option.visit_count} visits` : ""}
                  </div>
                </div>
              </li>
            )}
            renderInput={(props) => (
              <TextField
                {...props}
                label="Place visited"
                placeholder="Search companies and institutions"
                error={Boolean(errors.organization)}
                helperText={
                  errors.organization ||
                  (form.organization ? form.organization.town : "")
                }
              />
            )}
          />
          <Button
            variant="outlined"
            onClick={() => setNewPlace(search.trim())}
            sx={{ mt: -1 }}
          >
            Add a new place
          </Button>

          <TextField
            type="datetime-local"
            label="When"
            value={form.visited_at}
            onChange={(e) => set("visited_at", e.target.value)}
            error={Boolean(errors.visited_at)}
            helperText={errors.visited_at}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Step>

        <Step n={2} title="People">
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

          {form.mode === "team" && (
            <>
              {myTeams.length > 1 && (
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
              {team && (
                <div>
                  <span className="fv-field-label">
                    Who was with you? Everyone ticked gets credit.
                  </span>
                  <div className="fv-chips">
                    {team.members
                      .filter((m) => m.id !== (visit?.author.id ?? me.id))
                      .map((m) => {
                        const on = form.participants.includes(m.id);
                        return (
                          <Chip
                            key={m.id}
                            label={m.name}
                            role="checkbox"
                            aria-checked={on}
                            variant={on ? "filled" : "outlined"}
                            className={on ? "fv-chip-selected" : undefined}
                            onClick={() => toggleParticipant(m.id)}
                          />
                        );
                      })}
                  </div>
                  {errors.participants && (
                    <p className="fv-overdue" style={{ fontSize: 13 }}>
                      {errors.participants}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </Step>

        <Step n={3} title="How it went">
          {chipGroup("purpose", PURPOSES, form.purpose)}
          {chipGroup("outcome", OUTCOMES, form.outcome)}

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
        </Step>

        <Step n={4} title="Who you met">
          <TextField
            label="Who you met"
            value={form.met_name}
            onChange={(e) => set("met_name", e.target.value)}
          />
          <TextField
            label="Their role"
            placeholder="For example, procurement officer"
            value={form.met_role}
            onChange={(e) => set("met_role", e.target.value)}
          />
          <TextField
            label="Notes"
            multiline
            minRows={3}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
          />
        </Step>

        <Step n={5} title="What happens next">
          <TextField
            label="Next step"
            value={form.next_step}
            onChange={(e) => set("next_step", e.target.value)}
            slotProps={{ htmlInput: { maxLength: 300 } }}
          />
          <TextField
            type="date"
            label="Follow up on"
            value={form.follow_up_on}
            onChange={(e) => set("follow_up_on", e.target.value)}
            error={Boolean(errors.follow_up_on)}
            helperText={errors.follow_up_on}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            label="Possible deal value (GHS)"
            inputMode="decimal"
            value={form.deal_value}
            onChange={(e) =>
              set("deal_value", e.target.value.replace(/[^0-9.]/g, ""))
            }
            error={Boolean(errors.deal_value)}
            helperText={errors.deal_value}
          />

          <div>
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
                  locating ? (
                    <CircularProgress size={18} />
                  ) : (
                    <MyLocationOutlined />
                  )
                }
              >
                {locating ? "Finding you…" : "Add my location"}
              </Button>
            )}
          </div>
        </Step>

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

        <div className="fv-sticky">
          <Button type="submit" fullWidth size="large" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Log visit"}
          </Button>
        </div>
      </form>

      {newPlace !== null && (
        <OrganizationDialog
          initialName={newPlace}
          onClose={() => setNewPlace(null)}
          onSaved={(org) => {
            setNewPlace(null);
            setOptions((list) => [org, ...list]);
            set("organization", org);
          }}
        />
      )}
    </Screen>
  );
}
