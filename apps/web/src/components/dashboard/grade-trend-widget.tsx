import Link from "next/link";
import type { StudentSnapshotRow } from "@/domain/dashboard";
import type { GradeTrendSummary } from "@/domain/dashboard-analytics";

const SERIES_COLORS = [
  "var(--accent)",
  "var(--success)",
  "var(--warning)",
  "var(--danger)",
];

export function GradeTrendWidget({
  trend,
  snapshots,
  gradebookHref,
}: {
  trend: GradeTrendSummary;
  snapshots: StudentSnapshotRow[];
  gradebookHref: string;
}) {
  const minY = trend.minPercent;
  const maxY = trend.maxPercent;
  const span = Math.max(10, maxY - minY);
  const topPad = 16;
  const bottomY = 104;
  const leftX = 34;
  const rightX = 368;
  const count = Math.max(2, trend.labels.length);

  const xFor = (idx: number) => leftX + (idx / (count - 1)) * (rightX - leftX);
  const yFor = (pct: number) => bottomY - ((pct - minY) / span) * (bottomY - topPad);

  const midY = Math.round((minY + maxY) / 2);
  const yTicks = [maxY, midY, minY];

  const delta = trend.overallDeltaPercent;
  const deltaBadgeClass =
    delta == null
      ? "bg-surface-muted text-muted"
      : delta > 0
        ? "bg-success-soft text-success"
        : delta < 0
          ? "bg-danger-soft text-danger"
          : "bg-surface-muted text-muted";
  const deltaText =
    delta == null
      ? "8-week trend"
      : delta > 0
        ? `+${delta}% trend`
        : delta < 0
          ? `${delta}% trend`
          : "Steady";

  const snapshotByStudentId = new Map(snapshots.map((s) => [s.studentId, s]));

  return (
    <section
      aria-labelledby="grade-trend-heading"
      className="ui-card flex flex-col justify-between p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="grade-trend-heading"
            className="text-base font-semibold tracking-tight text-foreground"
          >
            Grade Trend
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Cumulative weighted score over the last {trend.labels.length} weeks
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${deltaBadgeClass}`}
        >
          {deltaText}
        </span>
      </div>

      {!trend.hasAnyData ? (
        <div className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-7 text-center">
          <p className="text-sm font-medium text-foreground">
            No graded assessments yet
          </p>
          <p className="mt-1 text-xs text-muted">
            Grade submissions to unlock 8-week student trend lines.
          </p>
          <Link
            href={gradebookHref}
            className="mt-3 inline-flex rounded-md bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:opacity-90"
          >
            Open Gradebook
          </Link>
        </div>
      ) : (
        <div className="mt-3">
          <svg
            viewBox="0 0 384 124"
            className="h-[124px] w-full"
            role="img"
            aria-label="8-week cumulative grade trend chart"
          >
            {yTicks.map((tick) => {
              const y = yFor(tick);
              return (
                <g key={tick}>
                  <line
                    x1={leftX}
                    y1={y}
                    x2={rightX}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray="3,3"
                  />
                  <text
                    x={leftX - 6}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fill="var(--muted)"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {trend.series.map((s, sIdx) => {
              const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
              const coords = s.points
                .map((pct, idx) =>
                  pct == null ? null : { x: xFor(idx), y: yFor(pct), pct },
                )
                .filter((p): p is { x: number; y: number; pct: number } => p != null);
              if (coords.length === 0) return null;

              const linePoints = coords.map((p) => `${p.x},${p.y}`).join(" ");
              const last = coords[coords.length - 1];
              const first = coords[0];
              const areaPath =
                sIdx === 0 && coords.length > 1
                  ? `M ${first.x} ${first.y} ${coords.slice(1).map((p) => `L ${p.x} ${p.y}`).join(" ")} L ${last.x} ${bottomY} L ${first.x} ${bottomY} Z`
                  : null;

              return (
                <g key={s.studentId}>
                  {areaPath ? (
                    <path d={areaPath} fill={color} opacity="0.1" />
                  ) : null}
                  {coords.length > 1 ? (
                    <polyline
                      fill="none"
                      stroke={color}
                      strokeWidth={sIdx === 0 ? "2.4" : "2"}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      strokeDasharray={sIdx > 0 ? "4,3" : undefined}
                      points={linePoints}
                    />
                  ) : null}
                  <circle cx={last.x} cy={last.y} r="4" fill={color}>
                    <title>{`${s.studentName}: ${last.pct}%`}</title>
                  </circle>
                </g>
              );
            })}

            <text
              x={leftX}
              y="120"
              textAnchor="start"
              fontSize="10"
              fill="var(--muted)"
            >
              {trend.labels[0]}
            </text>
            <text
              x={rightX}
              y="120"
              textAnchor="end"
              fontSize="10"
              fill="var(--muted)"
            >
              {trend.labels[trend.labels.length - 1]}
            </text>
          </svg>
        </div>
      )}

      {trend.series.length > 0 ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {trend.series.slice(0, 4).map((s, sIdx) => {
            const color = SERIES_COLORS[sIdx % SERIES_COLORS.length];
            const snap = snapshotByStudentId.get(s.studentId);
            return (
              <div
                key={s.studentId}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/40 px-3 py-2 text-xs"
              >
                <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  <span className="truncate">{s.studentName}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-foreground">
                  {snap?.averageGradeLabel ??
                    (s.latestPercent != null ? `${s.latestPercent}%` : "—")}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
