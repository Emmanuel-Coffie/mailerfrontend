import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Button, Chip } from "@mui/material";
import { useMe } from "../auth";
import {
  OUTCOMES,
  daysAgo,
  fieldApi,
  formatDay,
  formatMoney,
  type Outcome,
  type Summary,
} from "../api";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import ApartmentOutlined from "@mui/icons-material/ApartmentOutlined";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import HandshakeOutlined from "@mui/icons-material/HandshakeOutlined";
import InsightsOutlined from "@mui/icons-material/InsightsOutlined";
import {
  Empty,
  LoadError,
  OUTCOME_TONE,
  PersonDot,
  RowsSkeleton,
  SWATCHES,
  Screen,
  swatchFor,
  useLoad,
} from "../ui";

const PERIODS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "Year" },
];

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Ranking({
  title,
  rows,
  teams = false,
}: {
  title: string;
  rows: (Summary & { id: number; name: string })[];
  teams?: boolean;
}) {
  const top = Math.max(1, ...rows.map((r) => r.visits));
  return (
    <section className="fv-section">
      <h2>{title}</h2>
      <div className="fv-panel">
        {rows.length === 0 && (
          <Empty title="No one here yet" icon={<InsightsOutlined />} />
        )}
        {rows.map((row) => {
          const tone = swatchFor(
            teams ? `team-${row.id}-${row.name}` : row.name,
          );
          return (
            <div key={row.id} className="fv-item">
              {teams ? (
                <span
                  className="fv-team-mark"
                  style={{ background: tone.fill, color: tone.ink }}
                  aria-hidden
                >
                  {row.name.slice(0, 1).toUpperCase()}
                </span>
              ) : (
                <PersonDot name={row.name} size={40} />
              )}
              <span style={{ minWidth: 0 }}>
                <span className="fv-item-line">
                  <span className="fv-row-title">{row.name}</span>
                  <span className="fv-row-side">
                    {count(row.visits, "visit")}, {row.deals_won} won
                  </span>
                </span>
                <span className="fv-meter" aria-hidden>
                  <span
                    style={{
                      width: `${(row.visits / top) * 100}%`,
                      background: tone.bold,
                    }}
                  />
                </span>
                <span className="fv-row-meta" style={{ display: "block" }}>
                  {count(row.organizations, "place")}, {row.new_organizations}{" "}
                  new, {count(row.proposals_requested, "proposal")} requested
                </span>
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Metric({
  value,
  label,
  icon,
  tone,
}: {
  value: string | number;
  label: string;
  icon: React.ReactNode;
  tone: number;
}) {
  const swatch = SWATCHES[tone];
  return (
    <div className="fv-metric" style={{ background: swatch.fill }}>
      <span
        className="fv-metric-icon"
        style={{ color: swatch.ink }}
        aria-hidden
      >
        {icon}
      </span>
      <strong style={{ color: swatch.ink }}>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

export function PerformanceScreen() {
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const scope = params.get("scope") || "me";
  const [days, setDays] = useState(30);
  const report = useLoad(
    () =>
      fieldApi.performance({ scope, from: daysAgo(days - 1), to: daysAgo(0) }),
    [scope, days],
  );

  const allTeams = useLoad<{ id: number; name: string }[]>(
    () => (me.is_manager ? fieldApi.teams() : Promise.resolve(me.teams)),
    [me],
  );
  const scopes = [
    { key: "me", label: "Me" },
    ...(allTeams.data ?? me.teams).map((t) => ({
      key: `team:${t.id}`,
      label: t.name,
    })),
    ...(me.is_manager ? [{ key: "all", label: "Everyone" }] : []),
  ];
  const data = report.data;
  const canDownload =
    me.is_manager ||
    scope === "me" ||
    me.teams.some((t) => t.is_lead && scope === `team:${t.id}`);
  const peak = data ? Math.max(1, ...data.daily.map((d) => d.visits)) : 1;
  const outcomes = data
    ? (Object.keys(OUTCOMES) as Outcome[]).filter(
        (o) => data.totals.outcomes[o],
      )
    : [];

  return (
    <Screen
      title="Performance"
      back="/field/more"
      action={
        canDownload ? (
          <Button
            component={RouterLink}
            to={`/field/export?scope=${encodeURIComponent(scope)}`}
            variant="outlined"
            startIcon={<DownloadOutlined />}
          >
            Report
          </Button>
        ) : undefined
      }
    >
      <div
        className="fv-scroll-chips"
        role="tablist"
        aria-label="Whose numbers"
      >
        {scopes.map((s) => (
          <Chip
            key={s.key}
            role="tab"
            aria-selected={scope === s.key}
            label={s.label}
            className={scope === s.key ? "fv-chip-selected" : undefined}
            variant={scope === s.key ? "filled" : "outlined"}
            onClick={() => setParams({ scope: s.key }, { replace: true })}
          />
        ))}
      </div>
      <div
        className="fv-chips"
        role="tablist"
        aria-label="Period"
        style={{ margin: "10px 0 16px" }}
      >
        {PERIODS.map((p) => (
          <Chip
            key={p.days}
            size="small"
            role="tab"
            aria-selected={days === p.days}
            label={p.label}
            className={days === p.days ? "fv-chip-selected" : undefined}
            variant={days === p.days ? "filled" : "outlined"}
            onClick={() => setDays(p.days)}
          />
        ))}
      </div>

      {report.error ? (
        <LoadError error={report.error} retry={report.retry} />
      ) : !data ? (
        <RowsSkeleton rows={5} />
      ) : (
        <>
          <div className="fv-metric-grid">
            <Metric
              value={data.totals.visits}
              label="Visits"
              icon={<AssignmentOutlined />}
              tone={0}
            />
            <Metric
              value={data.totals.organizations}
              label={`Places reached, ${data.totals.new_organizations} new`}
              icon={<ApartmentOutlined />}
              tone={1}
            />
            <Metric
              value={data.totals.proposals_requested}
              label="Proposals requested"
              icon={<DescriptionOutlined />}
              tone={2}
            />
            <Metric
              value={data.totals.deals_won}
              label={
                Number(data.totals.deal_value_won) > 0
                  ? `Deals won, ${formatMoney(data.totals.deal_value_won)}`
                  : "Deals won"
              }
              icon={<HandshakeOutlined />}
              tone={4}
            />
          </div>

          <section className="fv-section">
            <h2>Visits per day</h2>
            <div className="fv-panel" style={{ padding: "8px 16px 12px" }}>
              <div
                className="fv-bars"
                role="img"
                aria-label={`Visits per day from ${formatDay(data.period.from)} to ${formatDay(data.period.to)}`}
              >
                {data.daily.map((d) => (
                  <div
                    key={d.date}
                    className={
                      !d.visits
                        ? "zero"
                        : d.visits === peak
                          ? "peak"
                          : undefined
                    }
                    style={{ height: `${(d.visits / peak) * 100}%` }}
                    title={`${formatDay(d.date)}: ${d.visits}`}
                  />
                ))}
              </div>
              <div className="fv-row-top fv-row-meta">
                <span>{formatDay(data.period.from)}</span>
                <span>{formatDay(data.period.to)}</span>
              </div>
            </div>
          </section>

          {outcomes.length > 0 && (
            <section className="fv-section">
              <h2>Outcomes</h2>
              <div className="fv-panel" style={{ padding: 16 }}>
                <div className="fv-stack" aria-hidden>
                  {outcomes.map((o) => (
                    <span
                      key={o}
                      style={{
                        flex: data.totals.outcomes[o] ?? 0,
                        background: OUTCOME_TONE[o],
                      }}
                    />
                  ))}
                </div>
                <ul className="fv-legend">
                  {outcomes.map((o) => (
                    <li key={o}>
                      <span
                        className="fv-dot"
                        style={{ color: OUTCOME_TONE[o] }}
                        aria-hidden
                      />
                      <span>{OUTCOMES[o]}</span>
                      <b>{data.totals.outcomes[o]}</b>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {data.teams && <Ranking title="Teams" rows={data.teams} teams />}
          {data.people && <Ranking title="People" rows={data.people} />}

          {data.organizations.length > 0 && (
            <section className="fv-section">
              <h2>Most visited</h2>
              <div className="fv-panel">
                {data.organizations.map((org, index) => (
                  <RouterLink
                    key={org.id}
                    to={`/field/places/${org.id}`}
                    className="fv-item"
                    style={{ alignItems: "center" }}
                  >
                    <span
                      className="fv-rank"
                      style={
                        index < 3
                          ? {
                              background: SWATCHES[[2, 0, 1][index]].fill,
                              color: SWATCHES[[2, 0, 1][index]].ink,
                            }
                          : undefined
                      }
                    >
                      {index + 1}
                    </span>
                    <span className="fv-item-line">
                      <span className="fv-row-title">{org.name}</span>
                      <span className="fv-row-side">
                        {count(org.visits, "visit")}
                      </span>
                    </span>
                  </RouterLink>
                ))}
              </div>
            </section>
          )}

          {data.regions.length > 0 && (
            <section className="fv-section">
              <h2>Regions</h2>
              <div className="fv-panel">
                {data.regions.map((r) => (
                  <div key={r.region} className="fv-row fv-row-top">
                    <span>{r.region}</span>
                    <span className="fv-row-side">{r.visits}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Screen>
  );
}
