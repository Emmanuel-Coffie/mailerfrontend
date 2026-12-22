import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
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
import AddOutlined from "@mui/icons-material/AddOutlined";
import ApartmentOutlined from "@mui/icons-material/ApartmentOutlined";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import LoginOutlined from "@mui/icons-material/LoginOutlined";
import ManageAccountsOutlined from "@mui/icons-material/ManageAccountsOutlined";
import PersonAddAlt1Outlined from "@mui/icons-material/PersonAddAlt1Outlined";
import ChevronRightOutlined from "@mui/icons-material/ChevronRightOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import HourglassTopOutlined from "@mui/icons-material/HourglassTopOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import LogoutOutlined from "@mui/icons-material/LogoutOutlined";
import PeopleAltOutlined from "@mui/icons-material/PeopleAltOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import { useFieldAuth, useMe } from "../auth";
import { NotificationSetting } from "../Notifications";
import {
  fieldApi,
  formatDay,
  formatTime,
  normalizeError,
  type AuditEntry,
  type JoinRequest,
  type Person,
  type Team,
} from "../api";
import {
  Empty,
  FaceStack,
  LoadError,
  PersonDot,
  RowsSkeleton,
  Screen,
  SWATCHES,
  swatchFor,
  useLoad,
} from "../ui";
import { useNotice } from "../../components/ui";

function Tile({
  to,
  icon,
  title,
  meta,
  count,
  tone,
}: {
  to: string;
  icon: ReactNode;
  title: string;
  meta: string;
  count?: number;
  tone: number;
}) {
  const swatch = SWATCHES[tone];
  return (
    <RouterLink to={to} className="fv-tile">
      <span
        className="fv-tile-icon"
        style={{ background: swatch.fill, color: swatch.ink }}
        aria-hidden
      >
        {icon}
      </span>
      <span className="fv-tile-title">{title}</span>
      <span className="fv-tile-meta">{meta}</span>
      {count ? (
        <span className="fv-tile-count" aria-label={`${count} waiting`}>
          {count}
        </span>
      ) : null}
    </RouterLink>
  );
}

function TeamCard({
  team,
  me,
  link,
}: {
  team: Team;
  me: number;
  link: boolean;
}) {
  const tone = swatchFor(`team-${team.id}-${team.name}`);
  const lead = team.members.find((m) => m.is_lead);
  const youLead = lead?.id === me;
  const body = (
    <>
      <span className="fv-team-band" style={{ background: tone.bold }} />
      <span className="fv-team-head">
        <span
          className="fv-team-mark"
          style={{ background: tone.fill, color: tone.ink }}
          aria-hidden
        >
          {team.name.slice(0, 1).toUpperCase()}
        </span>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span className="fv-team-name">{team.name}</span>
          {team.description && (
            <span className="fv-team-desc">{team.description}</span>
          )}
        </span>
        {youLead && (
          <span
            className="fv-pill"
            style={{ background: tone.fill, color: tone.ink }}
          >
            You lead
          </span>
        )}
      </span>
      <span className="fv-team-foot">
        <FaceStack names={team.members.map((m) => m.name)} size={30} />
        <span className="fv-team-count">
          {team.members.length}{" "}
          {team.members.length === 1 ? "member" : "members"}
          {lead && !youLead ? `, led by ${lead.name.split(" ")[0]}` : ""}
        </span>
      </span>
    </>
  );
  return link ? (
    <RouterLink to={`/field/teams/${team.id}`} className="fv-team">
      {body}
    </RouterLink>
  ) : (
    <div className="fv-team">{body}</div>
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
  const joins = useLoad(
    () =>
      me.is_manager
        ? fieldApi.joinRequests("pending")
        : Promise.resolve([] as JoinRequest[]),
    [me.is_manager],
  );
  const mine = (teams.data ?? []).filter((t) =>
    t.members.some((m) => m.id === me.id),
  );
  const leads = mine.filter((t) =>
    t.members.some((m) => m.id === me.id && m.is_lead),
  ).length;
  const tone = swatchFor(me.name);

  return (
    <Screen title="Team">
      <div className="fv-me">
        <div
          className="fv-me-top"
          style={{ background: tone.fill, color: tone.ink }}
        >
          <PersonDot name={me.name} size={64} />
          <div style={{ minWidth: 0 }}>
            <div className="fv-me-name">{me.name}</div>
            <div className="fv-me-role">
              <span className="fv-pill" style={{ background: "#fff" }}>
                {me.is_manager ? "Field manager" : "Field staff"}
              </span>
              <span>@{me.username}</span>
            </div>
          </div>
        </div>
        <dl className="fv-me-stats">
          <div>
            <dt>Teams</dt>
            <dd>{teams.data ? mine.length : "–"}</dd>
          </div>
          <div>
            <dt>Leading</dt>
            <dd>{teams.data ? leads : "–"}</dd>
          </div>
        </dl>
      </div>

      <section className="fv-section">
        <h2>Your teams</h2>
        {teams.error && <LoadError error={teams.error} retry={teams.retry} />}
        {!teams.data && !teams.error && (
          <div className="fv-panel">
            <RowsSkeleton rows={2} />
          </div>
        )}
        <div className="fv-team-list">
          {teams.data && mine.length === 0 && me.is_manager && (
            <div className="fv-panel">
              <Empty title="You are not on a team yet">
                Add yourself to a team under Teams.
              </Empty>
            </div>
          )}
          {mine.map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              me={me.id}
              link={me.is_manager}
            />
          ))}
          {!me.is_manager && teams.data && (
            <JoinTeam
              memberOf={mine.map((t) => t.id)}
              hasTeams={mine.length > 0}
            />
          )}
        </div>
      </section>

      <section className="fv-section">
        <h2>{me.is_manager ? "Manage" : "Shortcuts"}</h2>
        <div className={me.is_manager ? "fv-tiles" : "fv-tiles fv-tiles-one"}>
          <Tile
            to="/field/performance"
            icon={<InsightsOutlined />}
            title="Performance"
            meta="Visits, places and deals"
            tone={1}
          />
          <Tile
            to="/field/export"
            icon={<DownloadOutlined />}
            title="Download a report"
            meta={
              me.is_manager
                ? "Everyone’s visits, PDF or Excel"
                : me.teams.some((t) => t.is_lead)
                  ? "Your team’s visits, PDF or Excel"
                  : "Your visits, PDF or Excel"
            }
            tone={5}
          />
          {me.is_manager && (
            <>
              <Tile
                to="/field/people"
                icon={<PeopleAltOutlined />}
                title="People"
                meta="Sign-ups, roles, access"
                count={pending.data?.length}
                tone={4}
              />
              <Tile
                to="/field/teams"
                icon={<GroupsOutlined />}
                title="Teams"
                meta="Members and join requests"
                count={joins.data?.length}
                tone={0}
              />
              <Tile
                to="/field/audit"
                icon={<HistoryOutlined />}
                title="Audit log"
                meta="Every sign-in and change"
                tone={3}
              />
            </>
          )}
        </div>
      </section>

      <section className="fv-section">
        <h2>Settings</h2>
        <NotificationSetting />
      </section>

      <Button
        variant="text"
        color="inherit"
        fullWidth
        startIcon={<LogoutOutlined />}
        className="fv-signout"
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

const RECENT_DAYS = 14;

/** Staff: ask to join a team, follow requests, cancel one still waiting. */
function JoinTeam({
  memberOf,
  hasTeams,
}: {
  memberOf: number[];
  hasTeams: boolean;
}) {
  const notify = useNotice();
  const requests = useLoad(() => fieldApi.joinRequests(), []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [teamId, setTeamId] = useState("");
  const [message, setMessage] = useState("");
  const directory = useLoad(
    () => (open ? fieldApi.teamDirectory() : Promise.resolve(null)),
    [open],
  );

  const all = requests.data ?? [];
  const waiting = all.filter((r) => r.status === "pending");
  const since = Date.now() - RECENT_DAYS * 86_400_000;
  // Approved requests already show as teams, so only recent declines appear.
  const declined = all.filter(
    (r) =>
      r.status === "declined" &&
      r.decided_at !== null &&
      new Date(r.decided_at).getTime() > since,
  );
  const blocked = new Set([...memberOf, ...waiting.map((r) => r.team.id)]);
  const choices = (directory.data ?? []).filter((t) => !blocked.has(t.id));

  function close() {
    setOpen(false);
    setError("");
    setTeamId("");
    setMessage("");
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const sent = await fieldApi.askToJoin(Number(teamId), message.trim());
      requests.setData([sent, ...all]);
      notify("Request sent. A manager will review it.");
      close();
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(request: JoinRequest) {
    try {
      const done = await fieldApi.cancelJoin(request.id);
      requests.setData(all.map((r) => (r.id === done.id ? done : r)));
      notify(`Request to join ${request.team.name} cancelled`);
    } catch (err) {
      notify(normalizeError(err).message);
      requests.retry();
    }
  }

  return (
    <>
      {requests.error && (
        <LoadError error={requests.error} retry={requests.retry} />
      )}
      {waiting.map((r) => (
        <div key={r.id} className="fv-team fv-team-waiting">
          <span className="fv-team-head">
            <span className="fv-team-mark fv-team-mark-wait" aria-hidden>
              <HourglassTopOutlined fontSize="small" />
            </span>
            <span style={{ minWidth: 0, flex: 1 }}>
              <span className="fv-team-name">{r.team.name}</span>
              <span className="fv-team-desc">
                Waiting for a manager, asked {formatDay(r.created_at)}
              </span>
            </span>
            <Button variant="text" size="small" onClick={() => cancel(r)}>
              Cancel
            </Button>
          </span>
        </div>
      ))}
      {declined.map((r) => (
        <div key={r.id} className="fv-team-note" role="status">
          <strong>{r.team.name}: not approved</strong>
          {r.decided_by ? ` by ${r.decided_by.name}` : ""}
          {r.reason ? `. ${r.reason}` : "."} You can ask again.
        </div>
      ))}
      <button
        type="button"
        className="fv-team-add"
        onClick={() => setOpen(true)}
      >
        <span className="fv-team-add-icon" aria-hidden>
          <AddOutlined />
        </span>
        <span>
          <span className="fv-team-name">Ask to join a team</span>
          <span className="fv-team-desc">
            {hasTeams
              ? "Work with another group too"
              : "You are not on a team yet. Pick one and a manager will approve it."}
          </span>
        </span>
      </button>

      <Dialog open={open} onClose={close} fullWidth>
        <form onSubmit={send}>
          <DialogTitle>Ask to join a team</DialogTitle>
          <DialogContent>
            <div className="fv-form" style={{ paddingTop: 6 }}>
              {error && <Alert severity="error">{error}</Alert>}
              {directory.error && (
                <LoadError error={directory.error} retry={directory.retry} />
              )}
              <TextField
                select
                required
                label="Team"
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                disabled={!directory.data || choices.length === 0}
                helperText={
                  directory.data && choices.length === 0
                    ? "You are in every team, or already waiting on them."
                    : undefined
                }
              >
                {choices.map((t) => (
                  <MenuItem key={t.id} value={t.id}>
                    <span>
                      <span style={{ display: "block" }}>{t.name}</span>
                      <span className="fv-row-meta">
                        {t.description ||
                          `${t.member_count} ${t.member_count === 1 ? "member" : "members"}`}
                      </span>
                    </span>
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Note for the manager (optional)"
                placeholder="For example, I already cover Kumasi schools"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                multiline
                minRows={2}
                slotProps={{ htmlInput: { maxLength: 300 } }}
              />
            </div>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button variant="text" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" disabled={!teamId || busy}>
              Send request
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </>
  );
}

/** Managers: approve or decline requests to join a team. */
function JoinRequests({ onChange }: { onChange: () => void }) {
  const notify = useNotice();
  const requests = useLoad(() => fieldApi.joinRequests("pending"), []);
  const [declining, setDeclining] = useState<JoinRequest | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function decide(
    request: JoinRequest,
    action: () => Promise<JoinRequest>,
    message: string,
  ) {
    setBusy(request.id);
    setError("");
    try {
      await action();
      requests.setData(
        (requests.data ?? []).filter((r) => r.id !== request.id),
      );
      notify(message);
      setDeclining(null);
      setReason("");
      onChange();
    } catch (err) {
      setError(normalizeError(err).message);
      requests.retry();
    } finally {
      setBusy(null);
    }
  }

  if (requests.error)
    return (
      <section className="fv-section" style={{ marginTop: 0 }}>
        <LoadError error={requests.error} retry={requests.retry} />
      </section>
    );
  if (!requests.data?.length) return null;

  return (
    <section className="fv-section" style={{ marginTop: 0 }}>
      <h2>Join requests</h2>
      {error && !declining && (
        <Alert severity="error" sx={{ mb: 1.5 }}>
          {error}
        </Alert>
      )}
      <div className="fv-panel">
        {requests.data.map((r) => (
          <div key={r.id} className="fv-row">
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <PersonDot name={r.person.name} />
              <span style={{ minWidth: 0 }}>
                <span className="fv-row-title" style={{ display: "block" }}>
                  {r.person.name} wants to join {r.team.name}
                </span>
                <span className="fv-row-meta">
                  Asked {formatDay(r.created_at)}
                </span>
              </span>
            </div>
            {r.message && (
              <p className="fv-join-note">&ldquo;{r.message}&rdquo;</p>
            )}
            <div className="fv-join-actions">
              <Button
                variant="text"
                color="error"
                disabled={busy === r.id}
                onClick={() => {
                  setError("");
                  setDeclining(r);
                }}
              >
                Decline
              </Button>
              <Button
                disabled={busy === r.id}
                onClick={() =>
                  decide(
                    r,
                    () => fieldApi.approveJoin(r.id),
                    `${r.person.name} added to ${r.team.name}`,
                  )
                }
              >
                Approve
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog
        open={declining !== null}
        onClose={() => setDeclining(null)}
        fullWidth
      >
        <DialogTitle>
          Decline {declining?.person.name}&rsquo;s request?
        </DialogTitle>
        <DialogContent>
          <div className="fv-form" style={{ paddingTop: 6 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Reason (optional)"
              helperText={`${declining?.person.name ?? "They"} will see this.`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 300 } }}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="text" onClick={() => setDeclining(null)}>
            Keep it
          </Button>
          <Button
            color="error"
            disabled={busy !== null}
            onClick={() =>
              declining &&
              decide(
                declining,
                () => fieldApi.declineJoin(declining.id, reason.trim()),
                "Request declined",
              )
            }
          >
            Decline request
          </Button>
        </DialogActions>
      </Dialog>
    </section>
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
          <LoadError error={people.error} retry={people.retry} />
        )}
        {!people.data && !people.error && <RowsSkeleton />}
        {people.data && shown.length === 0 && (
          <Empty
            title={tab === "pending" ? "No one is waiting" : "No one here"}
            icon={<PeopleAltOutlined />}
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
            className="fv-item fv-item-button"
            onClick={() => setOpen(person)}
          >
            <PersonDot name={person.name} size={42} />
            <span style={{ minWidth: 0 }}>
              <span className="fv-item-line">
                <span className="fv-row-title">{person.name}</span>
                <ChevronRightOutlined color="action" />
              </span>
              <span className="fv-tags">
                <span
                  className="fv-pill"
                  style={
                    person.role === "manager"
                      ? { background: SWATCHES[3].fill, color: SWATCHES[3].ink }
                      : { background: SWATCHES[0].fill, color: SWATCHES[0].ink }
                  }
                >
                  {person.role === "manager" ? "Manager" : "Staff"}
                </span>
                {person.mailer_access && (
                  <span
                    className="fv-pill"
                    style={{
                      background: SWATCHES[1].fill,
                      color: SWATCHES[1].ink,
                    }}
                  >
                    Mailer access
                  </span>
                )}
                {person.teams.map((t) => {
                  const tone = swatchFor(`team-${t.id}-${t.name}`);
                  return (
                    <span
                      key={t.id}
                      className="fv-pill fv-pill-outline"
                      style={{ color: tone.ink, borderColor: tone.fill }}
                    >
                      <span
                        className="fv-dot"
                        style={{ color: tone.bold }}
                        aria-hidden
                      />
                      {t.name}
                      {t.is_lead ? " (lead)" : ""}
                    </span>
                  );
                })}
              </span>
              {person.status === "pending" && (
                <span className="fv-row-meta" style={{ display: "block" }}>
                  Signed up {formatDay(person.created_at)}. Tap to approve.
                </span>
              )}
            </span>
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
      <JoinRequests onChange={teams.retry} />
      <div className="fv-panel">
        {teams.error && <LoadError error={teams.error} retry={teams.retry} />}
        {!teams.data && !teams.error && <RowsSkeleton />}
        {teams.data?.length === 0 && (
          <Empty title="No teams yet" icon={<GroupsOutlined />}>
            Create a team, then add people to it.
          </Empty>
        )}
        {teams.data?.map((team) => {
          const tone = swatchFor(`team-${team.id}-${team.name}`);
          return (
            <RouterLink
              key={team.id}
              to={`/field/teams/${team.id}`}
              className="fv-item"
              style={{
                alignItems: "center",
                opacity: team.is_active ? 1 : 0.6,
              }}
            >
              <span
                className="fv-team-mark"
                style={{ background: tone.fill, color: tone.ink }}
                aria-hidden
              >
                {team.name.slice(0, 1).toUpperCase()}
              </span>
              <span style={{ minWidth: 0 }}>
                <span className="fv-item-line">
                  <span className="fv-row-title">
                    {team.is_active ? team.name : `${team.name} (inactive)`}
                  </span>
                  <ChevronRightOutlined color="action" />
                </span>
                <span className="fv-item-line">
                  {team.members.length ? (
                    <FaceStack
                      names={team.members.map((m) => m.name)}
                      size={26}
                    />
                  ) : (
                    <span className="fv-row-meta">No members yet</span>
                  )}
                  <span className="fv-row-meta">
                    {team.members.length}{" "}
                    {team.members.length === 1 ? "member" : "members"}
                  </span>
                </span>
              </span>
            </RouterLink>
          );
        })}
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
        <LoadError error={team.error} retry={team.retry} />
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
    <Screen title="Team" back="/field/teams">
      <div
        className="fv-hero"
        style={{ background: swatchFor(`team-${t.id}-${t.name}`).fill }}
      >
        <span
          className="fv-team-mark fv-team-mark-lg"
          style={{ color: swatchFor(`team-${t.id}-${t.name}`).ink }}
          aria-hidden
        >
          {t.name.slice(0, 1).toUpperCase()}
        </span>
        <div style={{ minWidth: 0 }}>
          <div className="fv-hero-title">
            {t.name}
            {t.is_active ? "" : " (inactive)"}
          </div>
          <div className="fv-hero-meta">
            {t.description ||
              `${t.members.length} ${t.members.length === 1 ? "member" : "members"}`}
          </div>
        </div>
      </div>
      <div style={{ height: 10 }} />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <div className="fv-panel">
        {t.members.length === 0 && (
          <Empty title="No members yet" icon={<GroupsOutlined />}>
            Add people below.
          </Empty>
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
              <PersonDot name={m.name} size={38} />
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
  { key: "report", label: "Downloads" },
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
  "team.join_requested": "Asked to join a team",
  "team.join_cancelled": "Cancelled a join request",
  "team.join_approved": "Approved a join request",
  "team.join_declined": "Declined a join request",
  "report.exported": "Downloaded a report",
};

function auditLook(action: string) {
  const group = action.split(".")[0];
  const failed = action === "login.failed" || action === "login.refused";
  const map: Record<string, [number, React.ReactNode]> = {
    login: [1, <LoginOutlined fontSize="small" />],
    account: [4, <PersonAddAlt1Outlined fontSize="small" />],
    person: [3, <ManageAccountsOutlined fontSize="small" />],
    visit: [2, <AssignmentOutlined fontSize="small" />],
    organization: [6, <ApartmentOutlined fontSize="small" />],
    team: [0, <GroupsOutlined fontSize="small" />],
    report: [5, <DownloadOutlined fontSize="small" />],
  };
  const [tone, icon] = map[group] ?? [7, <HistoryOutlined fontSize="small" />];
  if (failed)
    return {
      fill: "#f8dddb",
      ink: "#9b2c2c",
      icon: <ErrorOutline fontSize="small" />,
    };
  return { ...SWATCHES[tone], icon };
}

function AuditRow({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const changes = Object.entries(entry.changes);
  const detailed =
    changes.length > 0 || entry.reason || entry.ip || entry.user_agent;
  const look = auditLook(entry.action);
  return (
    <div className="fv-row fv-audit">
      <span
        className="fv-audit-icon"
        style={{ background: look.fill, color: look.ink }}
        aria-hidden
      >
        {look.icon}
      </span>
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
            error={state.error}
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
