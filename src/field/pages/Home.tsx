import { useEffect } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Button } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { useMe } from "../auth";
import { daysAgo, fieldApi, formatDay, isoDate, type Visit } from "../api";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import { Empty, LoadError, RowsSkeleton, SectionHead, useLoad } from "../ui";
import { NotificationCard } from "../Notifications";
import { VisitRow } from "./Visits";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good morning"
    : hour < 17
      ? "Good afternoon"
      : "Good evening";
}

const DUE_TONE = {
  overdue: { fill: "#f8dddb", ink: "#9b2c2c" },
  today: { fill: "#f6e5c8", ink: "#6b4410" },
  later: { fill: "#d5ebe6", ink: "#1d4f4b" },
};

function inDays(due: string) {
  const start = new Date(isoDate(new Date()) + "T00:00:00").getTime();
  const days = Math.round(
    (new Date(due + "T00:00:00").getTime() - start) / 86_400_000,
  );
  return days === 1 ? "Tomorrow" : `In ${days} days`;
}

export function FollowUpRow({ visit }: { visit: Visit }) {
  const today = isoDate(new Date());
  const due = visit.follow_up_on!;
  const state = due < today ? "overdue" : due === today ? "today" : "later";
  const tone = DUE_TONE[state];
  const date = new Date(due + "T00:00:00");
  return (
    <div className="fv-follow">
      <RouterLink to={`/field/visits/${visit.id}`} className="fv-item">
        <span
          className="fv-date-tile"
          style={{ background: tone.fill, color: tone.ink }}
          aria-hidden
        >
          <b>{date.getDate()}</b>
          <small>
            {date
              .toLocaleDateString(undefined, { month: "short" })
              .toUpperCase()}
          </small>
        </span>
        <span style={{ minWidth: 0 }}>
          <span className="fv-item-line">
            <span className="fv-row-title">{visit.organization.name}</span>
            <span className="fv-due" style={{ color: tone.ink }}>
              {state === "today"
                ? "Today"
                : state === "overdue"
                  ? "Overdue"
                  : inDays(due)}
            </span>
          </span>
          <span className="fv-row-meta" style={{ display: "block" }}>
            {visit.next_step || "Follow up on the last visit"}
          </span>
        </span>
      </RouterLink>
      <RouterLink
        to={`/field/log?organization=${visit.organization.id}`}
        className="fv-follow-log"
        aria-label={`Log a visit to ${visit.organization.name}`}
      >
        <AddOutlined fontSize="small" aria-hidden />
        Log visit
      </RouterLink>
    </div>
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

      <NotificationCard />

      <section className="fv-section">
        <SectionHead title="Follow-ups" />
        <div className="fv-panel">
          {followUps.error ? (
            <LoadError error={followUps.error} retry={followUps.retry} />
          ) : !followUps.data ? (
            <RowsSkeleton rows={2} />
          ) : followUps.data.length === 0 ? (
            <Empty
              title="Nothing to follow up"
              icon={<EventAvailableOutlined />}
            >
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
        <SectionHead title="Your latest visits" to="/field/visits" />
        <div className="fv-panel">
          {recent.error ? (
            <LoadError error={recent.error} retry={recent.retry} />
          ) : !recent.data ? (
            <RowsSkeleton rows={2} />
          ) : recent.data.results.length === 0 ? (
            <Empty title="No visits yet" icon={<AssignmentOutlined />}>
              Your first visit report will appear here.
            </Empty>
          ) : (
            recent.data.results
              .slice(0, 3)
              .map((visit) => <VisitRow key={visit.id} visit={visit} />)
          )}
        </div>
      </section>
    </>
  );
}
