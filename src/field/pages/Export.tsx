import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Chip, CircularProgress, TextField } from "@mui/material";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import GridOnOutlined from "@mui/icons-material/GridOnOutlined";
import IosShareOutlined from "@mui/icons-material/IosShareOutlined";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import { useMe } from "../auth";
import {
  daysAgo,
  fieldApi,
  formatDay,
  isoDate,
  normalizeError,
  type ExportKind,
} from "../api";
import { ErrorNotice } from "../../components/ui";
import type { ApiError } from "../../api/types";
import { LoadError, SWATCHES, Screen, useLoad } from "../ui";

const PERIODS = {
  week: "Last 7 days",
  month: "This month",
  last: "Last month",
  quarter: "Last 90 days",
  custom: "Choose dates",
};
type Period = keyof typeof PERIODS;

function range(period: Period): [string, string] {
  const now = new Date();
  if (period === "week") return [daysAgo(6), daysAgo(0)];
  if (period === "quarter") return [daysAgo(89), daysAgo(0)];
  if (period === "last")
    return [
      isoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
      isoDate(new Date(now.getFullYear(), now.getMonth(), 0)),
    ];
  return [isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), daysAgo(0)];
}

const FILES: Record<
  ExportKind,
  { name: string; what: string; tone: number; icon: React.ReactNode }
> = {
  pdf: {
    name: "PDF report",
    what: "Ready to print or send: charts, rankings and every visit.",
    tone: 5,
    icon: <PictureAsPdfOutlined />,
  },
  xlsx: {
    name: "Excel workbook",
    what: "Every detail in sheets you can filter, sort and add up.",
    tone: 4,
    icon: <GridOnOutlined />,
  },
};

function save(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function ExportScreen() {
  const me = useMe();
  const [params] = useSearchParams();
  const teams = useLoad<{ id: number; name: string }[]>(
    () =>
      me.is_manager
        ? fieldApi.teams()
        : Promise.resolve(me.teams.filter((t) => t.is_lead)),
    [me],
  );
  const scopes = [
    ...(me.is_manager ? [{ key: "all", label: "Everyone" }] : []),
    ...(teams.data ?? []).map((t) => ({ key: `team:${t.id}`, label: t.name })),
    { key: "me", label: "Only me" },
  ];
  const [scope, setScope] = useState(
    params.get("scope") || (me.is_manager ? "all" : "me"),
  );
  const [period, setPeriod] = useState<Period>("month");
  const [dates, setDates] = useState(() => range("month"));
  const [from, to] = dates;
  const wrongDates = !from || !to || from > to;
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [ready, setReady] = useState<File | null>(null);
  const [problem, setProblem] = useState<ApiError | null>(null);
  // A link can name a team this person does not lead; fall back to what they may download.
  const allowed = scopes.some((s) => s.key === scope);
  const chosen = allowed || teams.loading ? scope : scopes[0]!.key;

  const preview = useLoad(
    () =>
      wrongDates
        ? Promise.resolve(null)
        : fieldApi.performance({ scope: chosen, from, to }),
    [chosen, from, to],
  );
  useEffect(() => {
    setReady(null);
    setProblem(null);
  }, [chosen, from, to]);

  async function download(kind: ExportKind) {
    setBusy(kind);
    setProblem(null);
    setReady(null);
    try {
      const blob = await fieldApi.exportReport(kind, {
        scope: chosen,
        from,
        to,
      });
      const who = (scopes.find((s) => s.key === chosen)?.label ?? "report")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      const file = new File(
        [blob],
        `field-visits-${who}-${from}-to-${to}.${kind}`,
        { type: blob.type },
      );
      setReady(file);
      save(file);
    } catch (error) {
      setProblem(normalizeError(error));
    } finally {
      setBusy(null);
    }
  }

  const totals = preview.data?.totals;
  const canShare =
    ready !== null &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [ready] });

  return (
    <Screen title="Download a report" back="/field/more">
      <section className="fv-step">
        {scopes.length > 1 && (
          <div>
            <span className="fv-field-label">Whose visits?</span>
            <div
              className="fv-chips"
              role="radiogroup"
              aria-label="Whose visits"
            >
              {scopes.map((s) => (
                <Chip
                  key={s.key}
                  role="radio"
                  aria-checked={chosen === s.key}
                  label={s.label}
                  className={chosen === s.key ? "fv-chip-selected" : undefined}
                  variant={chosen === s.key ? "filled" : "outlined"}
                  onClick={() => setScope(s.key)}
                />
              ))}
            </div>
          </div>
        )}
        <div>
          <span className="fv-field-label">Which dates?</span>
          <div className="fv-chips" role="radiogroup" aria-label="Which dates">
            {(Object.keys(PERIODS) as Period[]).map((key) => (
              <Chip
                key={key}
                role="radio"
                aria-checked={period === key}
                label={PERIODS[key]}
                className={period === key ? "fv-chip-selected" : undefined}
                variant={period === key ? "filled" : "outlined"}
                onClick={() => {
                  setPeriod(key);
                  if (key !== "custom") setDates(range(key));
                }}
              />
            ))}
          </div>
        </div>
        {period === "custom" && (
          <div className="fv-two">
            <TextField
              type="date"
              label="From"
              value={from}
              onChange={(e) => setDates([e.target.value, to])}
              slotProps={{ inputLabel: { shrink: true } }}
              error={wrongDates}
            />
            <TextField
              type="date"
              label="To"
              value={to}
              onChange={(e) => setDates([from, e.target.value])}
              slotProps={{ inputLabel: { shrink: true } }}
              error={wrongDates}
              helperText={
                wrongDates ? "Choose a start before the end." : undefined
              }
            />
          </div>
        )}
      </section>

      <section className="fv-paper" aria-label="What’s in the report">
        <div className="fv-paper-dates">
          {wrongDates ? "–" : `${formatDay(from)} to ${formatDay(to)}`}
        </div>
        <dl>
          <div>
            <dt>Visits</dt>
            <dd>{totals?.visits ?? "–"}</dd>
          </div>
          <div>
            <dt>Places</dt>
            <dd>{totals?.organizations ?? "–"}</dd>
          </div>
          <div>
            <dt>Deals won</dt>
            <dd>{totals?.deals_won ?? "–"}</dd>
          </div>
        </dl>
      </section>
      {preview.error && (
        <LoadError error={preview.error} retry={preview.retry} />
      )}
      {problem && <ErrorNotice error={problem} />}

      <div className="fv-files">
        {(Object.keys(FILES) as ExportKind[]).map((kind) => {
          const file = FILES[kind];
          const tone = SWATCHES[file.tone];
          return (
            <button
              key={kind}
              type="button"
              className="fv-file"
              disabled={busy !== null || wrongDates}
              onClick={() => void download(kind)}
            >
              <span
                className="fv-file-icon"
                style={{ background: tone.fill, color: tone.ink }}
                aria-hidden
              >
                {file.icon}
              </span>
              <span>
                <strong>{file.name}</strong>
                <span className="fv-row-meta">
                  {busy === kind ? "Making your report…" : file.what}
                </span>
              </span>
              {busy === kind ? (
                <CircularProgress size={22} aria-label="Working" />
              ) : (
                <DownloadOutlined aria-hidden />
              )}
            </button>
          );
        })}
      </div>

      {ready && (
        <div className="fv-ready" role="status">
          <CheckOutlined aria-hidden />
          <div>
            <strong>Your report is ready</strong>
            <p className="fv-row-meta">{ready.name}</p>
            <div className="fv-choices">
              {canShare && (
                <Button
                  startIcon={<IosShareOutlined />}
                  onClick={() =>
                    void navigator
                      .share({ files: [ready] })
                      .catch(() => undefined)
                  }
                >
                  Share
                </Button>
              )}
              <Button variant="outlined" onClick={() => save(ready)}>
                Download again
              </Button>
            </div>
          </div>
        </div>
      )}
      <p className="fv-row-meta" style={{ marginTop: 14 }}>
        Reports include contact details and notes, so share them with care. Each
        download is recorded in the audit log.
      </p>
    </Screen>
  );
}
