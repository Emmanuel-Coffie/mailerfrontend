import { useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Chip } from "@mui/material";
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
import {
  Empty,
  LoadError,
  OUTCOME_TONE,
  RowsSkeleton,
  Screen,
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
}: {
  title: string;
  rows: (Summary & { id: number; name: string })[];
}) {
  const top = Math.max(1, ...rows.map((r) => r.visits));
  return (
    <section className="fv-section">
      <h2>{title}</h2>
      <div className="fv-panel">
        {rows.length === 0 && <Empty title="No one here yet" />}
        {rows.map((row) => (
          <div key={row.id} className="fv-row">
            <div className="fv-row-top">
              <span className="fv-row-title">{row.name}</span>
              <span className="fv-row-side">
                {count(row.visits, "visit")}, {row.deals_won} won
              </span>
            </div>
            <div className="fv-meter" aria-hidden>
              <div style={{ width: `${(row.visits / top) * 100}%` }} />
            </div>
            <div className="fv-row-meta">
              {count(row.organizations, "place")}, {row.new_organizations} new,{" "}
              {count(row.proposals_requested, "proposal")} requested
            </div>
          </div>
        ))}
      </div>
    </section>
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
  const peak = data ? Math.max(1, ...data.daily.map((d) => d.visits)) : 1;
  const outcomes = data
    ? (Object.keys(OUTCOMES) as Outcome[]).filter(
        (o) => data.totals.outcomes[o],
      )
    : [];

  return (
    <Screen title="Performance" back="/field/more">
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
        <LoadError message={report.error} retry={report.retry} />
      ) : !data ? (
        <RowsSkeleton rows={5} />
      ) : (
        <>
          <div className="fv-metrics">
            <div>
              <strong>{data.totals.visits}</strong>
              <span>Visits</span>
            </div>
            <div>
              <strong>{data.totals.organizations}</strong>
              <span>Places reached, {data.totals.new_organizations} new</span>
            </div>
            <div>
              <strong>{data.totals.proposals_requested}</strong>
              <span>Proposals requested</span>
            </div>
            <div>
              <strong>{data.totals.deals_won}</strong>
              <span>
                Deals won
                {Number(data.totals.deal_value_won) > 0 &&
                  `, ${formatMoney(data.totals.deal_value_won)}`}
              </span>
            </div>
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
                    className={d.visits ? undefined : "zero"}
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
              <div className="fv-panel">
                {outcomes.map((o) => (
                  <div key={o} className="fv-row">
                    <div className="fv-row-top">
                      <span style={{ fontWeight: 600 }}>{OUTCOMES[o]}</span>
                      <span className="fv-row-side">
                        {data.totals.outcomes[o]}
                      </span>
                    </div>
                    <div className="fv-meter" aria-hidden>
                      <div
                        style={{
                          width: `${((data.totals.outcomes[o] ?? 0) / data.totals.visits) * 100}%`,
                          background: OUTCOME_TONE[o],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {data.teams && <Ranking title="Teams" rows={data.teams} />}
          {data.people && <Ranking title="People" rows={data.people} />}

          {data.organizations.length > 0 && (
            <section className="fv-section">
              <h2>Most visited</h2>
              <div className="fv-panel">
                {data.organizations.map((org) => (
                  <RouterLink
                    key={org.id}
                    to={`/field/places/${org.id}`}
                    className="fv-row"
                  >
                    <div className="fv-row-top">
                      <span className="fv-row-title">{org.name}</span>
                      <span className="fv-row-side">{org.visits}</span>
                    </div>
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
