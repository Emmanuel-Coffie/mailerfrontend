import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";
import EditOutlined from "@mui/icons-material/EditOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import { useMe } from "../auth";
import {
  KINDS,
  OUTCOMES,
  PURPOSES,
  fieldApi,
  formatDay,
  formatMoney,
  formatTime,
  normalizeError,
  type HistoryEntry,
  type Page,
  type Visit,
} from "../api";
import {
  Empty,
  FaceStack,
  LoadError,
  OutcomeTag,
  PersonDot,
  PlaceBadge,
  RowsSkeleton,
  Screen,
  kindTone,
  useLoad,
} from "../ui";
import { useNotice } from "../../components/ui";

export function VisitRow({
  visit,
  showOrg = true,
}: {
  visit: Visit;
  showOrg?: boolean;
}) {
  return (
    <RouterLink to={`/field/visits/${visit.id}`} className="fv-item">
      <PlaceBadge kind={visit.organization.kind} size={42} />
      <span style={{ minWidth: 0 }}>
        <span className="fv-item-line">
          <span className="fv-row-title">
            {showOrg ? visit.organization.name : PURPOSES[visit.purpose]}
          </span>
          <span className="fv-row-side">{formatDay(visit.visited_at)}</span>
        </span>
        {showOrg && (
          <span className="fv-row-meta" style={{ display: "block" }}>
            {PURPOSES[visit.purpose]}
            {visit.mode === "team" && visit.team
              ? `, ${visit.team.name} team`
              : ""}
          </span>
        )}
        <span className="fv-item-line">
          {visit.is_void ? (
            <span className="fv-outcome" style={{ color: "#5f6e72" }}>
              Voided
            </span>
          ) : (
            <OutcomeTag outcome={visit.outcome} />
          )}
          <FaceStack
            names={visit.participants.map((p) => p.name)}
            max={4}
            size={26}
          />
        </span>
      </span>
    </RouterLink>
  );
}

/** Paged list with a "Show more" button. */
export function VisitList({
  params,
  empty,
  showOrg = true,
}: {
  params: Record<string, string | number | undefined>;
  empty: React.ReactNode;
  showOrg?: boolean;
}) {
  const [pages, setPages] = useState<Page<Visit>[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);

  async function load(page: number) {
    setLoading(true);
    setError("");
    try {
      const result = await fieldApi.visits({ ...params, page });
      setPages((current) => (page === 1 ? [result] : [...current, result]));
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setPages([]);
    void load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const visits = pages.flatMap((p) => p.results);
  const more = pages.at(-1)?.next;
  return (
    <div className="fv-panel">
      {visits.map((visit) => (
        <VisitRow key={visit.id} visit={visit} showOrg={showOrg} />
      ))}
      {loading && <RowsSkeleton rows={visits.length ? 1 : 4} />}
      {error && (
        <LoadError error={error} retry={() => load(pages.length + 1)} />
      )}
      {!loading && !error && visits.length === 0 && empty}
      {more && !loading && (
        <Button
          variant="text"
          fullWidth
          onClick={() => load(pages.length + 1)}
          sx={{ my: 1 }}
        >
          Show more
        </Button>
      )}
    </div>
  );
}

export function Visits() {
  const me = useMe();
  const [filter, setFilter] = useState<string>("mine");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filters = [
    { key: "mine", label: "Mine" },
    ...me.teams.map((t) => ({ key: `team:${t.id}`, label: t.name })),
    { key: "all", label: me.is_manager ? "Everyone" : "All I can see" },
    { key: "void", label: "Voided" },
  ];
  const params: Record<string, string | number | undefined> = {
    search: term || undefined,
  };
  if (filter === "mine") params.mine = 1;
  if (filter.startsWith("team:")) params.team = filter.slice(5);
  if (filter === "void") params.include_void = 1;

  return (
    <Screen title="Visits">
      <TextField
        type="search"
        placeholder="Search by place or person met"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        slotProps={{
          htmlInput: { "aria-label": "Search visits" },
          input: {
            startAdornment: (
              <SearchOutlined sx={{ color: "var(--color-secondary)", mr: 1 }} />
            ),
          },
        }}
        sx={{ mb: 1.5 }}
      />
      <div className="fv-scroll-chips" role="tablist" aria-label="Which visits">
        {filters.map((f) => (
          <Chip
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            label={f.label}
            variant={filter === f.key ? "filled" : "outlined"}
            className={filter === f.key ? "fv-chip-selected" : undefined}
            onClick={() => setFilter(f.key)}
          />
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        <VisitList
          params={params}
          empty={
            <Empty
              title={term ? "No visits match" : "No visits here yet"}
              icon={term ? <SearchOutlined /> : <AssignmentOutlined />}
            >
              {term ? "Try another name." : "Visits you log appear here."}
            </Empty>
          }
        />
      </div>
    </Screen>
  );
}

const FIELD_NAMES: Record<string, string> = {
  organization: "Place",
  visited_at: "When",
  mode: "Who went",
  team: "Team",
  participants: "People",
  purpose: "Purpose",
  met_name: "Met",
  met_role: "Their role",
  outcome: "Outcome",
  interest: "Interest",
  notes: "Notes",
  next_step: "Next step",
  follow_up_on: "Follow up on",
  deal_value: "Deal value",
  latitude: "Location",
  longitude: "Location",
  location_accuracy: "Location accuracy",
};

function show(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (Array.isArray(value)) return value.join(", ");
  if (field === "outcome")
    return OUTCOMES[value as keyof typeof OUTCOMES] ?? String(value);
  if (field === "purpose")
    return PURPOSES[value as keyof typeof PURPOSES] ?? String(value);
  if (field === "visited_at")
    return `${formatDay(String(value))}, ${formatTime(String(value))}`;
  return String(value);
}

const ACTIONS: Record<string, string> = {
  "visit.created": "Logged",
  "visit.updated": "Changed",
  "visit.voided": "Voided",
};

function History({ entries }: { entries: HistoryEntry[] }) {
  return (
    <ol className="fv-timeline">
      {entries.map((entry, index) => (
        <li key={index}>
          <strong>{ACTIONS[entry.action] ?? entry.action}</strong> by{" "}
          {entry.actor}
          <div className="fv-row-meta">
            {formatDay(entry.at)}, {formatTime(entry.at)}
          </div>
          {entry.action === "visit.updated" &&
            Object.entries(entry.changes).map(([field, [before, after]]) => (
              <div key={field} className="fv-change">
                {FIELD_NAMES[field] ?? field}: {show(field, before)} →{" "}
                {show(field, after)}
              </div>
            ))}
          {entry.reason && (
            <div className="fv-change">Reason: {entry.reason}</div>
          )}
        </li>
      ))}
    </ol>
  );
}

export function VisitDetail() {
  const { id = "" } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const notify = useNotice();
  const {
    data: visit,
    error,
    retry,
    setData,
  } = useLoad(() => fieldApi.visit(id), [id]);
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [voidError, setVoidError] = useState("");

  if (error)
    return (
      <Screen title="Visit" back="/field/visits">
        <LoadError error={error} retry={retry} />
      </Screen>
    );
  if (!visit)
    return (
      <Screen title="Visit" back="/field/visits">
        <RowsSkeleton />
      </Screen>
    );

  async function confirmVoid() {
    try {
      const updated = await fieldApi.voidVisit(visit!.id, reason.trim());
      setData({ ...updated, history: (await fieldApi.visit(id)).history });
      setVoiding(false);
      notify("Visit voided");
    } catch (err) {
      setVoidError(normalizeError(err).message);
    }
  }

  const ownRecent =
    visit.author.id === me.id &&
    Date.now() - new Date(visit.created_at).getTime() < 86400000;
  return (
    <Screen
      title="Visit report"
      back="/field/visits"
      action={
        visit.can_edit ? (
          <Button
            variant="outlined"
            startIcon={<EditOutlined />}
            onClick={() => navigate(`/field/visits/${visit.id}/edit`)}
          >
            Edit
          </Button>
        ) : undefined
      }
    >
      {visit.is_void && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This report was voided: {visit.void_reason}
        </Alert>
      )}
      <div
        className="fv-hero"
        style={{ background: kindTone(visit.organization.kind).fill }}
      >
        <PlaceBadge kind={visit.organization.kind} size={52} />
        <div style={{ minWidth: 0 }}>
          <RouterLink
            to={`/field/places/${visit.organization.id}`}
            className="fv-hero-title"
          >
            {visit.organization.name}
          </RouterLink>
          <div className="fv-hero-meta">
            {KINDS[visit.organization.kind]}, {visit.organization.town}
          </div>
        </div>
        <div className="fv-hero-foot">
          {visit.is_void ? (
            <span className="fv-outcome" style={{ color: "#5f6e72" }}>
              Voided
            </span>
          ) : (
            <OutcomeTag outcome={visit.outcome} />
          )}
          <span className="fv-hero-meta">
            {formatDay(visit.visited_at)}, {formatTime(visit.visited_at)}
          </span>
        </div>
      </div>
      <div className="fv-panel" style={{ padding: 16, marginTop: 10 }}>
        <dl className="fv-facts">
          <div>
            <dt>Purpose</dt>
            <dd>{PURPOSES[visit.purpose]}</dd>
          </div>
          <div>
            <dt>Interest</dt>
            <dd>
              {visit.interest ? (
                <span className="fv-dots" aria-label={`${visit.interest} of 5`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span
                      key={n}
                      className={n <= visit.interest! ? "on" : undefined}
                    />
                  ))}
                </span>
              ) : (
                "Not rated"
              )}
            </dd>
          </div>
          <div>
            <dt>Met</dt>
            <dd>
              {visit.met_name || "Not recorded"}
              {visit.met_role && (
                <div className="fv-row-meta">{visit.met_role}</div>
              )}
            </dd>
          </div>
          <div className="wide">
            <dt>
              {visit.mode === "team"
                ? `Team visit with ${visit.team?.name}`
                : "Solo visit"}
            </dt>
            <dd className="fv-chips" style={{ marginTop: 6 }}>
              {visit.participants.map((p) => (
                <Chip
                  key={p.id}
                  avatar={<PersonDot name={p.name} size={24} />}
                  label={p.name}
                  variant="outlined"
                />
              ))}
            </dd>
          </div>
          {visit.notes && (
            <div className="wide">
              <dt>Notes</dt>
              <dd style={{ fontWeight: 400, whiteSpace: "pre-wrap" }}>
                {visit.notes}
              </dd>
            </div>
          )}
          {(visit.next_step || visit.follow_up_on) && (
            <div className="wide">
              <dt>Next step</dt>
              <dd>
                {visit.next_step || "Follow up"}
                {visit.follow_up_on && (
                  <div className="fv-row-meta">
                    By {formatDay(visit.follow_up_on)}
                  </div>
                )}
              </dd>
            </div>
          )}
          {visit.deal_value && (
            <div>
              <dt>Deal value</dt>
              <dd>{formatMoney(visit.deal_value)}</dd>
            </div>
          )}
          {visit.latitude && visit.longitude && (
            <div>
              <dt>Location</dt>
              <dd>
                <a
                  href={`https://www.google.com/maps?q=${visit.latitude},${visit.longitude}`}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Open in Maps
                </a>
                {visit.location_accuracy !== null && (
                  <div className="fv-row-meta">
                    Within about {visit.location_accuracy} m
                  </div>
                )}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {visit.history && visit.history.length > 0 && (
        <section className="fv-section">
          <h2>History</h2>
          <div className="fv-panel" style={{ padding: "16px 16px 4px" }}>
            <History entries={visit.history} />
          </div>
        </section>
      )}

      {visit.can_edit && (
        <Button
          color="error"
          variant="text"
          fullWidth
          sx={{ mt: 2 }}
          onClick={() => setVoiding(true)}
        >
          Void this report
        </Button>
      )}
      {!visit.can_edit &&
        !visit.is_void &&
        !ownRecent &&
        visit.author.id === me.id && (
          <p className="fv-row-meta" style={{ textAlign: "center" }}>
            Reports lock 24 hours after they are logged. Ask a manager to
            correct this one.
          </p>
        )}

      <Dialog open={voiding} onClose={() => setVoiding(false)} fullWidth>
        <DialogTitle>Void this report?</DialogTitle>
        <DialogContent>
          <p style={{ marginTop: 0 }}>
            It stops counting in performance numbers but stays in the history.
          </p>
          {voidError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {voidError}
            </Alert>
          )}
          <TextField
            autoFocus
            label="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            helperText="For example, logged twice by mistake."
          />
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setVoiding(false)}>
            Keep it
          </Button>
          <Button
            color="error"
            disabled={reason.trim().length < 5}
            onClick={confirmVoid}
          >
            Void report
          </Button>
        </DialogActions>
      </Dialog>
    </Screen>
  );
}
