import { useEffect, useState, type ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Avatar, IconButton, Skeleton, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import AccountBalanceOutlined from "@mui/icons-material/AccountBalanceOutlined";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import ChurchOutlined from "@mui/icons-material/ChurchOutlined";
import LocalHospitalOutlined from "@mui/icons-material/LocalHospitalOutlined";
import PlaceOutlined from "@mui/icons-material/PlaceOutlined";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import VolunteerActivismOutlined from "@mui/icons-material/VolunteerActivismOutlined";
import {
  KINDS,
  normalizeError,
  OUTCOMES,
  initials,
  type Kind,
  type Outcome,
} from "./api";
import { ErrorNotice } from "../components/ui";
import type { ApiError } from "../api/types";

export const OUTCOME_TONE: Record<Outcome, string> = {
  interested: "#287457",
  needs_follow_up: "#9a6418",
  proposal_requested: "#356b93",
  deal_won: "#1d5c3f",
  not_interested: "#5f6e72",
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

/** Tints that sit with the teal brand; each pairs a soft fill with dark ink (WCAG AA). */
export const SWATCHES = [
  { ink: "#1d4f4b", fill: "#d5ebe6", bold: "#2f7a72" }, // teal
  { ink: "#24476b", fill: "#d9e6f3", bold: "#3d6f9e" }, // blue
  { ink: "#6b4410", fill: "#f6e5c8", bold: "#b07a22" }, // amber
  { ink: "#5a2f66", fill: "#eadcf0", bold: "#86529a" }, // plum
  { ink: "#1f5a37", fill: "#d8eedd", bold: "#3a8a5a" }, // green
  { ink: "#7a2840", fill: "#f5dbe2", bold: "#b0466a" }, // rose
  { ink: "#4a4a14", fill: "#ecebc9", bold: "#8a8526" }, // olive
  { ink: "#2b3f74", fill: "#dde2f6", bold: "#5468b0" }, // indigo
] as const;

/** The same name always gets the same colour. */
export function swatchFor(key: string | number) {
  const text = String(key);
  let hash = 0;
  for (let i = 0; i < text.length; i++)
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return SWATCHES[Math.abs(hash) % SWATCHES.length];
}

export function PersonDot({
  name,
  size = 30,
}: {
  name: string;
  size?: number;
}) {
  const tone = swatchFor(name);
  return (
    <Avatar
      title={name}
      sx={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        fontWeight: 700,
        bgcolor: tone.fill,
        color: tone.ink,
        border: "2px solid #fff",
      }}
    >
      {initials(name)}
    </Avatar>
  );
}

/** Overlapping avatars, with a count for anyone left over. */
export function FaceStack({
  names,
  max = 5,
  size = 30,
}: {
  names: string[];
  max?: number;
  size?: number;
}) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className="fv-faces" aria-label={names.join(", ")}>
      {shown.map((name) => (
        <PersonDot key={name} name={name} size={size} />
      ))}
      {extra > 0 && (
        <span
          className="fv-faces-more"
          style={{ width: size, height: size }}
          aria-hidden
        >
          +{extra}
        </span>
      )}
    </span>
  );
}

/** Each kind of place gets its own icon and colour, used wherever a place appears. */
const KIND_LOOK: Record<Kind, { icon: typeof SchoolOutlined; tone: number }> = {
  school: { icon: SchoolOutlined, tone: 1 },
  hospital: { icon: LocalHospitalOutlined, tone: 5 },
  company: { icon: BusinessOutlined, tone: 2 },
  government: { icon: AccountBalanceOutlined, tone: 7 },
  ngo: { icon: VolunteerActivismOutlined, tone: 4 },
  religious: { icon: ChurchOutlined, tone: 3 },
  other: { icon: PlaceOutlined, tone: 6 },
};

export function kindTone(kind: Kind) {
  return SWATCHES[(KIND_LOOK[kind] ?? KIND_LOOK.other).tone];
}

export function PlaceBadge({ kind, size = 40 }: { kind: Kind; size?: number }) {
  const look = KIND_LOOK[kind] ?? KIND_LOOK.other;
  const tone = SWATCHES[look.tone];
  const Icon = look.icon;
  return (
    <span
      className="fv-place-badge"
      title={KINDS[kind]}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: tone.fill,
        color: tone.ink,
      }}
    >
      <Icon sx={{ fontSize: size * 0.5 }} aria-hidden />
    </span>
  );
}

/** A section heading with an optional link on the right. */
export function SectionHead({
  title,
  to,
  link = "See all",
}: {
  title: string;
  to?: string;
  link?: string;
}) {
  return (
    <div className="fv-section-head">
      <h2>{title}</h2>
      {to && (
        <RouterLink to={to} className="fv-section-link">
          {link}
        </RouterLink>
      )}
    </div>
  );
}

export function Empty({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="fv-empty">
      {icon && (
        <span className="fv-empty-icon" aria-hidden>
          {icon}
        </span>
      )}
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
