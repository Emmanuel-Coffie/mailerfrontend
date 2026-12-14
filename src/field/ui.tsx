import { useEffect, useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Avatar, IconButton, Skeleton, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import { normalizeError, OUTCOMES, initials, type Outcome } from "./api";
import { ErrorNotice } from "../components/ui";
import type { ApiError } from "../api/types";

export const OUTCOME_TONE: Record<Outcome, string> = {
  interested: "#287457",
  needs_follow_up: "#9a6418",
  proposal_requested: "#356b93",
  deal_won: "#1d5c3f",
  not_interested: "#78878b",
  deal_lost: "#bd3e3e",
};

export function OutcomeTag({ outcome }: { outcome: Outcome }) {
  return (
    <span className="fv-outcome" style={{ color: OUTCOME_TONE[outcome] }}>
      <span aria-hidden className="fv-dot" />
      {OUTCOMES[outcome]}
    </span>
  );
}

export function Screen({
  title,
  back,
  action,
  children,
}: {
  title: string;
  back?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    document.title = `${title} · GreenHaul Field`;
  }, [title]);
  return (
    <section className="fv-screen">
      <header className="fv-screen-head">
        {back && (
          <IconButton
            component={RouterLink}
            to={back}
            aria-label="Back"
            edge="start"
          >
            <ArrowBackOutlined />
          </IconButton>
        )}
        <Typography variant="h1" className="fv-title">
          {title}
        </Typography>
        {action && <div className="fv-head-action">{action}</div>}
      </header>
      {children}
    </section>
  );
}

export function PersonDot({
  name,
  size = 30,
}: {
  name: string;
  size?: number;
}) {
  return (
    <Avatar
      title={name}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        fontWeight: 700,
        bgcolor: "var(--color-soft)",
        color: "var(--color-dark)",
        border: "2px solid #fff",
      }}
    >
      {initials(name)}
    </Avatar>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="fv-empty">
      <strong>{title}</strong>
      {children && <div>{children}</div>}
    </div>
  );
}

export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="fv-row">
          <Skeleton width="60%" />
          <Skeleton width="35%" />
        </div>
      ))}
    </div>
  );
}

/** Load data for a screen, with a retry. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{
    data: T | null;
    error: ApiError | null;
    loading: boolean;
  }>({ data: null, error: null, loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    load().then(
      (data) => live && setState({ data, error: null, loading: false }),
      (error) =>
        live &&
        setState({
          data: null,
          error: normalizeError(error),
          loading: false,
        }),
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt]);
  return {
    ...state,
    retry: () => setAttempt((n) => n + 1),
    setData: (data: T) => setState({ data, error: null, loading: false }),
  };
}

/** A screen or section that could not load: what happened, what to do, and a retry. */
export function LoadError({
  error,
  retry,
}: {
  error: ApiError | string | null;
  retry: () => void;
}) {
  if (!error) return null;
  const problem: ApiError =
    typeof error === "string"
      ? {
          message: error,
          fieldErrors: {},
          title: "This didn't load",
          kind: "unknown",
        }
      : error;
  return <ErrorNotice error={problem} retry={retry} />;
}
