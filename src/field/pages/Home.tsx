import { useEffect } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { useMe } from "../auth";
import { daysAgo, fieldApi, formatDay, isoDate, type Visit } from "../api";
import { Empty, LoadError, OutcomeTag, RowsSkeleton, useLoad } from "../ui";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}

export function FollowUpRow({ visit }: { visit: Visit }) {
  const today = isoDate(new Date());
  const due = visit.follow_up_on!;
  const overdue = due < today;
  return (
    <RouterLink to={`/field/visits/${visit.id}`} className="fv-row">
      <div className="fv-row-top">
        <span className="fv-row-title">{visit.organization.name}</span>
        <span className={overdue ? "fv-overdue" : "fv-row-side"}>
          {due === today
            ? "Today"
            : overdue
              ? `Overdue since ${formatDay(due)}`
              : formatDay(due)}
        </span>
      </div>
      <div className="fv-row-meta">
        {visit.next_step || "Follow up on the last visit"}
      </div>
    </RouterLink>
  );
}

export function Home() {
  const me = useMe();
  const week = useLoad(
    () =>
      fieldApi.performance({ scope: "me", from: daysAgo(6), to: daysAgo(0) }),
    [],
  );
  const followUps = useLoad(() => fieldApi.followUps(), []);
  const recent = useLoad(() => fieldApi.visits({ mine: 1, page_size: 3 }), []);
  useEffect(() => {
    document.title = "Home · GreenHaul Field";
  }, []);
  const today = isoDate(new Date());
  const firstName = me.name.split(" ")[0];

  return (
    <>
      <section className="fv-hello" aria-label="Your week">
        <h1>
          {greeting()}, {firstName}
        </h1>
        <p>
          {me.teams.length
            ? me.teams.map((team) => team.name).join(", ")
            : "Not on a team yet"}
        </p>
        {week.data ? (
          <>
            <ol
              className="fv-route"
              aria-label="Visits on each of the last seven days"
            >
              {week.data.daily.map((day) => (
                <li
                  key={day.date}
                  className={`fv-stop${day.visits ? " has" : ""}${day.date === today ? " today" : ""}`}
                  aria-label={`${formatDay(day.date)}: ${day.visits} visits`}
                >
                  <span className="fv-stop-mark">{day.visits || ""}</span>
                  {new Date(day.date + "T00:00:00").toLocaleDateString(
                    undefined,
                    { weekday: "narrow" },
                  )}
                </li>
              ))}
            </ol>
            <div className="fv-tally">
              <div>
                <strong>{week.data.totals.visits}</strong>
                <span>visits this week</span>
              </div>
              <div>
                <strong>{week.data.totals.organizations}</strong>
                <span>places</span>
              </div>
              <div>
                <strong>
                  {week.data.totals.proposals_requested +
                    week.data.totals.deals_won}
                </strong>
                <span>proposals and deals</span>
              </div>
            </div>
          </>
        ) : (
          <div style={{ height: 150 }} />
        )}
      </section>

      <div style={{ marginTop: 14 }}>
        <Button
          component={RouterLink}
          to="/field/log"
          fullWidth
          size="large"
          startIcon={<AddOutlined />}
        >
          Log a visit
        </Button>
      </div>

      <section className="fv-section">
        <h2>Follow-ups</h2>
        <div className="fv-panel">
          {followUps.error ? (
            <LoadError message={followUps.error} retry={followUps.retry} />
          ) : !followUps.data ? (
            <RowsSkeleton rows={2} />
          ) : followUps.data.length === 0 ? (
            <Empty title="Nothing to follow up">
              Add a follow-up date when you log a visit and it shows here.
            </Empty>
          ) : (
            followUps.data
              .slice(0, 6)
              .map((visit) => <FollowUpRow key={visit.id} visit={visit} />)
          )}
        </div>
      </section>

      <section className="fv-section">
        <h2>Your latest visits</h2>
        <div className="fv-panel">
          {recent.error ? (
            <LoadError message={recent.error} retry={recent.retry} />
          ) : !recent.data ? (
            <RowsSkeleton rows={2} />
          ) : recent.data.results.length === 0 ? (
            <Empty title="No visits yet">
              Your first visit report will appear here.
            </Empty>
          ) : (
            recent.data.results.slice(0, 3).map((visit) => (
              <RouterLink
                key={visit.id}
                to={`/field/visits/${visit.id}`}
                className="fv-row"
              >
                <div className="fv-row-top">
                  <span className="fv-row-title">
                    {visit.organization.name}
                  </span>
                  <span className="fv-row-side">
                    {formatDay(visit.visited_at)}
                  </span>
                </div>
                <OutcomeTag outcome={visit.outcome} />
              </RouterLink>
            ))
          )}
        </div>
      </section>
    </>
  );
}
