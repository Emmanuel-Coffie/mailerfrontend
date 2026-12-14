import { useEffect, useState, type FormEvent } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Badge,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Switch,
  TextField,
  useMediaQuery,
} from "@mui/material";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { useFieldAuth, useMe } from "../auth";
import {
  fieldApi,
  formatDay,
  formatTime,
  normalizeError,
  type AuditEntry,
  type Person,
  type Team,
} from "../api";
import {
  Empty,
  LoadError,
  PersonDot,
  RowsSkeleton,
  Screen,
  useLoad,
} from "../ui";
import { useNotice } from "../../components/ui";

function LinkRow({
  to,
  title,
  meta,
  badge,
}: {
  to: string;
  title: string;
  meta: string;
  badge?: number;
}) {
  return (
    <RouterLink
      to={to}
      className="fv-row fv-row-top"
      style={{ alignItems: "center" }}
    >
      <span>
        <span className="fv-row-title">{title}</span>
        <span className="fv-row-meta" style={{ display: "block" }}>
          {meta}
        </span>
      </span>
      <Badge color="error" badgeContent={badge} sx={{ mr: 1 }}>
        <ChevronRightOutlined color="action" />
      </Badge>
    </RouterLink>
  );
}

export function More() {
  const me = useMe();
  const { logout } = useFieldAuth();
  const navigate = useNavigate();
  const teams = useLoad(() => fieldApi.teams(), []);
  const pending = useLoad(
    () =>
      me.is_manager
        ? fieldApi.people("pending")
        : Promise.resolve([] as Person[]),
    [me.is_manager],
  );
  const mine = (teams.data ?? []).filter((t) =>
    t.members.some((m) => m.id === me.id),
  );

  return (
    <Screen title="Team">
      <div
        className="fv-panel"
        style={{ padding: 16, display: "flex", gap: 12, alignItems: "center" }}
      >
        <PersonDot name={me.name} size={46} />
        <div style={{ minWidth: 0 }}>
          <div className="fv-row-title">{me.name}</div>
          <div className="fv-row-meta">
            {me.is_manager ? "Field manager" : "Field staff"}, signed in as{" "}
            {me.username}
          </div>
        </div>
      </div>

      <section className="fv-section">
        <div className="fv-panel">
          <LinkRow
            to="/field/performance"
            title="Performance"
            meta="Visits, places reached and deals for you and your teams"
          />
        </div>
      </section>

      <section className="fv-section">
        <h2>Your teams</h2>
        <div className="fv-panel">
          {teams.error && (
            <LoadError message={teams.error} retry={teams.retry} />
          )}
          {!teams.data && !teams.error && <RowsSkeleton rows={1} />}
          {teams.data && mine.length === 0 && (
            <Empty title="You are not on a team yet">
              A manager adds you to a team.
            </Empty>
          )}
          {mine.map((team) => (
            <div key={team.id} className="fv-row">
              <div className="fv-row-title">{team.name}</div>
              <div className="fv-row-meta">
                {team.members
                  .map((m) => (m.is_lead ? `${m.name} (lead)` : m.name))
                  .join(", ")}
              </div>
            </div>
          ))}
        </div>
      </section>

      {me.is_manager && (
        <section className="fv-section">
          <h2>Manage</h2>
          <div className="fv-panel">
            <LinkRow
              to="/field/people"
              title="People"
              meta="Approve sign-ups, roles and access"
              badge={pending.data?.length || undefined}
            />
            <LinkRow
              to="/field/teams"
              title="Teams"
              meta="Create teams and choose members"
            />
            <LinkRow
              to="/field/audit"
              title="Audit log"
              meta="Every sign-in and change, with who and when"
            />
          </div>
        </section>
      )}

      <Button
        variant="outlined"
        fullWidth
        sx={{ mt: 3 }}
        onClick={() => {
          logout();
          navigate("/field/login", { replace: true });
        }}
      >
        Sign out
      </Button>
    </Screen>
  );
}

/* People ------------------------------------------------------------------ */

const STATUS_LABEL: Record<Person["status"], string> = {
  pending: "Waiting for approval",
  active: "Active",
  rejected: "Rejected",
  suspended: "Suspended",
};

function PersonDialog({
  person,
  teams,
  onClose,
  onChanged,
}: {
  person: Person;
  teams: Team[];
  onClose: () => void;
  onChanged: (person: Person) => void;
}) {
  const me = useMe();
  const notify = useNotice();
  const fullScreen = useMediaQuery("(max-width: 600px)");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [teamToAdd, setTeamToAdd] = useState("");

  async function change(
    update: Parameters<typeof fieldApi.changePerson>[1],
    message: string,
  ) {
    setBusy(true);
    setError("");
    try {
      onChanged(await fieldApi.changePerson(person.id, { ...update, reason }));
      notify(message);
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function membership(teamId: number, add: boolean) {
    setBusy(true);
    setError("");
    try {
      if (add) await fieldApi.setMember(teamId, person.id, false);
      else await fieldApi.removeMember(teamId, person.id);
      const refreshed = (await fieldApi.people()).find(
        (p) => p.id === person.id,
      );
      if (refreshed) onChanged(refreshed);
      setTeamToAdd("");
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  const available = teams.filter(
    (t) => t.is_active && !person.teams.some((pt) => pt.id === t.id),
  );
  return (
    <Dialog open onClose={onClose} fullScreen={fullScreen} fullWidth>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <PersonDot name={person.name} size={40} />
        <span style={{ flex: 1, minWidth: 0 }}>
          {person.name}
          <span className="fv-row-meta" style={{ display: "block" }}>
            {STATUS_LABEL[person.status]}
          </span>
        </span>
        <IconButton aria-label="Close" onClick={onClose}>
          <CloseOutlined />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <div className="fv-form">
          {error && <Alert severity="error">{error}</Alert>}
          <dl className="fv-facts">
            <div>
              <dt>Username</dt>
              <dd>{person.username}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${person.phone.replace(/\s/g, "")}`}>
                  {person.phone}
                </a>
              </dd>
            </div>
            <div className="wide">
              <dt>Email</dt>
              <dd>{person.email}</dd>
            </div>
            <div>
              <dt>Signed up</dt>
              <dd>{formatDay(person.created_at)}</dd>
            </div>
            <div>
              <dt>Last sign-in</dt>
              <dd>
                {person.last_login ? formatDay(person.last_login) : "Never"}
              </dd>
            </div>
          </dl>

          <TextField
            label="Note for the audit log (optional)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />

          {person.status === "pending" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              <Button
                color="error"
                variant="outlined"
                disabled={busy}
                onClick={() =>
                  change({ status: "rejected" }, "Sign-up rejected")
                }
              >
                Reject
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  change({ status: "active" }, `${person.name} approved`)
                }
              >
                Approve
              </Button>
            </div>
          ) : person.status === "active" ? (
            <Button
              color="error"
              variant="outlined"
              disabled={busy}
              onClick={() =>
                change({ status: "suspended" }, "Account suspended")
              }
            >
              Suspend account
            </Button>
          ) : (
            <Button
              disabled={busy}
              onClick={() =>
                change({ status: "active" }, "Account reactivated")
              }
            >
              Reactivate account
            </Button>
          )}

          <TextField
            select
            label="Role"
            value={person.role}
            disabled={busy}
            onChange={(e) =>
              change({ role: e.target.value as Person["role"] }, "Role changed")
            }
            helperText="Managers see everyone’s visits, approve sign-ups and read the audit log."
          >
            <MenuItem value="staff">Field staff</MenuItem>
            <MenuItem value="manager">Field manager</MenuItem>
          </TextField>

          {me.is_mailer_admin && (
            <FormControlLabel
              control={
                <Switch
                  checked={person.mailer_access}
                  disabled={busy}
                  onChange={(e) =>
                    change(
                      { mailer_access: e.target.checked },
                      e.target.checked
                        ? "Mailer access granted"
                        : "Mailer access removed",
                    )
                  }
                />
              }
              label="Can also sign in to the Mailer"
            />
          )}

          <div>
            <span className="fv-field-label">Teams</span>
            <div className="fv-chips">
              {person.teams.length === 0 && (
                <span className="fv-row-meta">Not on a team</span>
              )}
              {person.teams.map((t) => (
                <Chip
                  key={t.id}
                  label={t.name}
                  onDelete={busy ? undefined : () => membership(t.id, false)}
                />
              ))}
            </div>
            {person.status === "active" && available.length > 0 && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                <TextField
                  select
                  label="Add to team"
                  value={teamToAdd}
                  onChange={(e) => setTeamToAdd(e.target.value)}
                >
                  {available.map((t) => (
                    <MenuItem key={t.id} value={t.id}>
                      {t.name}
                    </MenuItem>
                  ))}
                </TextField>
                <Button
                  disabled={!teamToAdd || busy}
                  onClick={() => membership(Number(teamToAdd), true)}
                >
                  Add
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function People() {
  const me = useMe();
  const people = useLoad(() => fieldApi.people(), []);
  const teams = useLoad(() => fieldApi.teams(), []);
  const [tab, setTab] = useState<"pending" | "active" | "other">("pending");
  const [open, setOpen] = useState<Person | null>(null);
  const list = people.data ?? [];
  const counts = {
    pending: list.filter((p) => p.status === "pending").length,
    active: list.filter((p) => p.status === "active").length,
    other: list.filter(
      (p) => p.status === "rejected" || p.status === "suspended",
    ).length,
  };
  useEffect(() => {
    if (people.data && counts.pending === 0 && tab === "pending")
      setTab("active");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [people.data]);
  const shown = list.filter((p) =>
    tab === "other"
      ? p.status === "rejected" || p.status === "suspended"
      : p.status === tab,
  );

  return (
    <Screen title="People" back="/field/more">
      <div
        className="fv-scroll-chips"
        role="tablist"
        aria-label="Account status"
      >
        {(
          [
            ["pending", "Waiting"],
            ["active", "Active"],
            ["other", "Suspended or rejected"],
          ] as const
        ).map(([key, label]) => (
          <Chip
            key={key}
            role="tab"
            aria-selected={tab === key}
            label={`${label} (${counts[key]})`}
            className={tab === key ? "fv-chip-selected" : undefined}
            variant={tab === key ? "filled" : "outlined"}
            onClick={() => setTab(key)}
          />
        ))}
      </div>
      <div className="fv-panel" style={{ marginTop: 12 }}>
        {people.error && (
          <LoadError message={people.error} retry={people.retry} />
        )}
        {!people.data && !people.error && <RowsSkeleton />}
        {people.data && shown.length === 0 && (
          <Empty
            title={tab === "pending" ? "No one is waiting" : "No one here"}
          >
            {tab === "pending"
              ? "New sign-ups from /field/signup appear here for approval."
              : undefined}
          </Empty>
        )}
        {shown.map((person) => (
          <button
            key={person.id}
            type="button"
            className="fv-row fv-row-top"
            onClick={() => setOpen(person)}
            style={{
              width: "100%",
              background: "none",
              border: 0,
              borderBottom: "1px solid var(--color-subtle)",
              textAlign: "left",
              cursor: "pointer",
              alignItems: "center",
              font: "inherit",
            }}
          >
            <span
              style={{
                display: "flex",
                gap: 10,
                alignItems: "center",
                minWidth: 0,
              }}
            >
              <PersonDot name={person.name} />
              <span style={{ minWidth: 0 }}>
                <span className="fv-row-title" style={{ display: "block" }}>
                  {person.name}
                </span>
                <span className="fv-row-meta">
                  {person.role === "manager" ? "Manager" : "Staff"}
                  {person.teams.length
                    ? `, ${person.teams.map((t) => t.name).join(", ")}`
                    : ""}
                  {person.mailer_access ? ", Mailer access" : ""}
                </span>
              </span>
            </span>
            <ChevronRightOutlined color="action" />
          </button>
        ))}
      </div>
      {!me.is_mailer_admin && (
        <p className="fv-row-meta" style={{ marginTop: 12 }}>
          Only Mailer administrators can give someone access to the Mailer.
        </p>
      )}
      {open && (
        <PersonDialog
          person={open}
          teams={teams.data ?? []}
          onClose={() => setOpen(null)}
          onChanged={(changed) => {
            setOpen(changed);
            people.setData(
              list.map((p) => (p.id === changed.id ? changed : p)),
            );
          }}
        />
      )}
    </Screen>
  );
}

/* Teams ------------------------------------------------------------------- */

export function Teams() {
  const teams = useLoad(() => fieldApi.teams(), []);
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const team = await fieldApi.createTeam({
        name: String(form.get("name")).trim(),
        description: String(form.get("description")).trim(),
      });
      navigate(`/field/teams/${team.id}`);
    } catch (err) {
      setError(normalizeError(err).message);
    }
  }

  return (
    <Screen
      title="Teams"
      back="/field/more"
      action={<Button onClick={() => setCreating(true)}>New team</Button>}
    >
      <div className="fv-panel">
        {teams.error && <LoadError message={teams.error} retry={teams.retry} />}
        {!teams.data && !teams.error && <RowsSkeleton />}
        {teams.data?.length === 0 && (
          <Empty title="No teams yet">
            Create a team, then add people to it.
          </Empty>
        )}
        {teams.data?.map((team) => (
          <LinkRow
            key={team.id}
            to={`/field/teams/${team.id}`}
            title={team.is_active ? team.name : `${team.name} (inactive)`}
            meta={
              team.members.length
                ? team.members.map((m) => m.name).join(", ")
                : "No members yet"
            }
          />
        ))}
      </div>
      <Dialog open={creating} onClose={() => setCreating(false)} fullWidth>
        <form onSubmit={create}>
          <DialogTitle>New team</DialogTitle>
          <DialogContent>
            <div className="fv-form" style={{ paddingTop: 6 }}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                name="name"
                label="Team name"
                required
                autoFocus
                slotProps={{ htmlInput: { maxLength: 100 } }}
              />
              <TextField
                name="description"
                label="What the team covers"
                placeholder="For example, Kumasi schools"
                slotProps={{ htmlInput: { maxLength: 300 } }}
              />
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button variant="text" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button type="submit">Create team</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Screen>
  );
}

export function TeamDetail() {
  const { id = "" } = useParams();
  const notify = useNotice();
  const team = useLoad(() => fieldApi.team(id), [id]);
  const people = useLoad(() => fieldApi.people("active"), []);
  const [adding, setAdding] = useState("");
  const [error, setError] = useState("");

  async function run(action: () => Promise<Team | unknown>, message: string) {
    setError("");
    try {
      await action();
      team.setData(await fieldApi.team(id));
      notify(message);
    } catch (err) {
      setError(normalizeError(err).message);
    }
  }

  if (team.error)
    return (
      <Screen title="Team" back="/field/teams">
        <LoadError message={team.error} retry={team.retry} />
      </Screen>
    );
  if (!team.data)
    return (
      <Screen title="Team" back="/field/teams">
        <RowsSkeleton />
      </Screen>
    );
  const t = team.data;
  const candidates = (people.data ?? []).filter(
    (p) => !t.members.some((m) => m.id === p.id),
  );

  return (
    <Screen title={t.name} back="/field/teams">
      {t.description && (
        <p className="fv-row-meta" style={{ marginTop: -4 }}>
          {t.description}
        </p>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <div className="fv-panel">
        {t.members.length === 0 && (
          <Empty title="No members yet">Add people below.</Empty>
        )}
        {t.members.map((m) => (
          <div
            key={m.id}
            className="fv-row fv-row-top"
            style={{ alignItems: "center" }}
          >
            <span
              style={{
                display: "flex",
                gap: 10,
                alignItems: "center",
                minWidth: 0,
              }}
            >
              <PersonDot name={m.name} />
              <span>
                <span className="fv-row-title" style={{ display: "block" }}>
                  {m.name}
                </span>
                <span className="fv-row-meta">
                  Since {formatDay(m.joined_at)}
                </span>
              </span>
            </span>
            <span style={{ display: "flex", alignItems: "center" }}>
              <FormControlLabel
                control={
                  <Switch
                    size="small"
                    checked={m.is_lead}
                    onChange={(e) =>
                      run(
                        () => fieldApi.setMember(t.id, m.id, e.target.checked),
                        e.target.checked
                          ? `${m.name} leads ${t.name}`
                          : "Lead removed",
                      )
                    }
                  />
                }
                label="Lead"
              />
              <IconButton
                aria-label={`Remove ${m.name}`}
                onClick={() =>
                  run(
                    () => fieldApi.removeMember(t.id, m.id),
                    `${m.name} removed`,
                  )
                }
              >
                <CloseOutlined />
              </IconButton>
            </span>
          </div>
        ))}
      </div>
      {t.is_active && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto",
            gap: 8,
            marginTop: 14,
          }}
        >
          <TextField
            select
            label="Add a person"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            disabled={!candidates.length}
            helperText={
              candidates.length
                ? undefined
                : "Everyone active is already in this team."
            }
          >
            {candidates.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            disabled={!adding}
            onClick={() =>
              run(
                () => fieldApi.setMember(t.id, Number(adding), false),
                "Member added",
              ).then(() => setAdding(""))
            }
          >
            Add
          </Button>
        </div>
      )}
      <Button
        component={RouterLink}
        to={`/field/performance?scope=team:${t.id}`}
        variant="outlined"
        fullWidth
        sx={{ mt: 3 }}
      >
        See team performance
      </Button>
      <Button
        variant="text"
        color={t.is_active ? "error" : "primary"}
        fullWidth
        sx={{ mt: 1 }}
        onClick={() =>
          run(
            () => fieldApi.updateTeam(t.id, { is_active: !t.is_active }),
            t.is_active ? "Team marked inactive" : "Team reactivated",
          )
        }
      >
        {t.is_active ? "Mark team inactive" : "Reactivate team"}
      </Button>
    </Screen>
  );
}

/* Audit log --------------------------------------------------------------- */

const AUDIT_FILTERS = [
  { key: "", label: "Everything" },
  { key: "login", label: "Sign-ins" },
  { key: "account", label: "Sign-ups" },
  { key: "person", label: "Accounts" },
  { key: "visit", label: "Visits" },
  { key: "organization", label: "Places" },
  { key: "team", label: "Teams" },
];

const ACTION_LABEL: Record<string, string> = {
  login: "Signed in",
  "login.failed": "Failed sign-in",
  "login.refused": "Sign-in refused",
  "account.signup": "Signed up",
  "person.updated": "Changed an account",
  "visit.created": "Logged a visit",
  "visit.updated": "Changed a visit",
  "visit.voided": "Voided a visit",
  "organization.created": "Added a place",
  "organization.updated": "Changed a place",
  "team.created": "Created a team",
  "team.updated": "Changed a team",
  "team.member_added": "Added a team member",
  "team.member_updated": "Changed a team member",
  "team.member_removed": "Removed a team member",
};

function AuditRow({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const changes = Object.entries(entry.changes);
  const detailed =
    changes.length > 0 || entry.reason || entry.ip || entry.user_agent;
  return (
    <div className="fv-row">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        disabled={!detailed}
        style={{
          all: "unset",
          display: "block",
          width: "100%",
          cursor: detailed ? "pointer" : "default",
        }}
      >
        <div className="fv-row-top">
          <span
            className="fv-row-title"
            style={{
              color:
                entry.action === "login.failed"
                  ? "var(--color-error)"
                  : undefined,
            }}
          >
            {ACTION_LABEL[entry.action] ?? entry.action}
          </span>
          <span className="fv-row-side">
            {formatDay(entry.at)}, {formatTime(entry.at)}
          </span>
        </div>
        <div className="fv-row-meta">
          {entry.actor || "Unknown"}
          {entry.target_label &&
          !(
            entry.target_type === "user" &&
            String(entry.actor_id) === entry.target_id
          )
            ? `: ${entry.target_label}`
            : ""}
        </div>
      </button>
      <Collapse in={open}>
        <div style={{ paddingTop: 8 }}>
          {changes.map(([field, [before, after]]) => (
            <div key={field} className="fv-change">
              {field.replace(/_/g, " ")}:{" "}
              {before === null || before === "" ? "empty" : String(before)} →{" "}
              {after === null || after === "" ? "empty" : String(after)}
            </div>
          ))}
          {entry.reason && (
            <div className="fv-change">Reason: {entry.reason}</div>
          )}
          {entry.ip && <div className="fv-change">IP address: {entry.ip}</div>}
          {entry.user_agent && (
            <div className="fv-change">Device: {entry.user_agent}</div>
          )}
        </div>
      </Collapse>
    </div>
  );
}

export function AuditLog() {
  const [action, setAction] = useState("");
  const [rows, setRows] = useState<AuditEntry[]>([]);
  const [page, setPage] = useState(1);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => setPage(1), [action]);
  useEffect(() => {
    let live = true;
    setState({ loading: true, error: "" });
    fieldApi.audit({ action: action || undefined, page }).then(
      (result) => {
        if (!live) return;
        setRows((current) =>
          page === 1 ? result.results : [...current, ...result.results],
        );
        setNext(result.next);
        setState({ loading: false, error: "" });
      },
      (err) =>
        live &&
        setState({ loading: false, error: normalizeError(err).message }),
    );
    return () => {
      live = false;
    };
  }, [action, page, attempt]);

  return (
    <Screen title="Audit log" back="/field/more">
      <p className="fv-row-meta" style={{ marginTop: -4 }}>
        A permanent record. Entries cannot be edited or deleted.
      </p>
      <div
        className="fv-scroll-chips"
        role="tablist"
        aria-label="Kind of event"
      >
        {AUDIT_FILTERS.map((f) => (
          <Chip
            key={f.key}
            role="tab"
            aria-selected={action === f.key}
            label={f.label}
            className={action === f.key ? "fv-chip-selected" : undefined}
            variant={action === f.key ? "filled" : "outlined"}
            onClick={() => setAction(f.key)}
          />
        ))}
      </div>
      <div className="fv-panel" style={{ marginTop: 12 }}>
        {rows.map((entry) => (
          <AuditRow key={entry.id} entry={entry} />
        ))}
        {state.loading && <RowsSkeleton rows={rows.length ? 1 : 6} />}
        {state.error && (
          <LoadError
            message={state.error}
            retry={() => setAttempt((n) => n + 1)}
          />
        )}
        {!state.loading && !state.error && rows.length === 0 && (
          <Empty title="Nothing recorded yet" />
        )}
        {next && !state.loading && (
          <Button
            variant="text"
            fullWidth
            onClick={() => setPage((p) => p + 1)}
            sx={{ my: 1 }}
          >
            Show more
          </Button>
        )}
      </div>
    </Screen>
  );
}
