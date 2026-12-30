import Link from "next/link";
import {
  formatHoursLabel,
  type WeeklyHoursSummary,
} from "@/domain/dashboard-analytics";

export function WeeklyHoursChart({
  summary,
  logsHref,
}: {
  summary: WeeklyHoursSummary;
  logsHref: string;
}) {
  const chartHeight = 148;
  const baselineY = 162;
  const maxAxis = Math.max(
    summary.targetHours * 1.15,
    summary.maxWeekHours * 1.15,
    10,
  );
  const scaleY = (hours: number) => Math.max(0, (hours / maxAxis) * chartHeight);
  const targetY = baselineY - scaleY(summary.targetHours);

  const ticks = [0, Math.round(maxAxis / 3), Math.round((maxAxis * 2) / 3), Math.round(maxAxis)];

  return (
    <section
      aria-labelledby="weekly-hours-heading"
      className="ui-card flex flex-col justify-between p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="weekly-hours-heading"
            className="text-base font-semibold tracking-tight text-foreground"
          >
            Weekly Instructional Hours
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Unified across lessons, videos, reading logs, field trips, and activities
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] bg-accent"
            />
            Lessons
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] bg-accent/45"
            />
            Reading
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] bg-success"
            />
            Field Trips
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-[3px] bg-warning"
            />
            Activities
          </span>
        </div>
      </div>

      {!summary.hasAnyHours ? (
        <div className="mt-5 rounded-lg border border-dashed border-border-strong px-4 py-8 text-center">
          <p className="text-sm font-medium text-foreground">
            No instructional hours logged in the last 7 weeks yet
          </p>
          <p className="mt-1 text-xs text-muted">
            Completed lessons, video time, reading logs, field trips, and activities appear here automatically.
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <Link
              href={logsHref}
              className="rounded-md bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:opacity-90"
            >
              Open Logs &amp; Hours
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <svg
            viewBox="0 0 680 194"
            className="h-[194px] w-full min-w-[460px]"
            role="img"
            aria-label={`Weekly instructional hours chart showing ${formatHoursLabel(summary.thisWeekHours)} logged this week against a ${summary.targetHours}h target`}
          >
            {ticks.map((tick) => {
              const y = baselineY - scaleY(tick);
              return (
                <g key={tick}>
                  <line
                    x1="36"
                    y1={y}
                    x2="622"
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray={tick === 0 ? undefined : "3,3"}
                  />
                  <text
                    x="30"
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="10.5"
                    fill="var(--muted)"
                  >
                    {tick}h
                  </text>
                </g>
              );
            })}

            <line
              x1="36"
              y1={targetY}
              x2="622"
              y2={targetY}
              stroke="var(--accent)"
              strokeWidth="1.2"
              strokeDasharray="5,4"
              opacity="0.55"
            />
            <text
              x="628"
              y={targetY + 3.5}
              fontSize="10.5"
              fontWeight="600"
              fill="var(--accent)"
            >
              {summary.targetHours}h goal
            </text>

            {summary.buckets.map((bucket, idx) => {
              const x = 58 + idx * 80;
              const barW = 40;
              const gap = 2;

              const segments = [
                { value: bucket.lessonsHours, fill: "var(--accent)", opacity: 1, name: "Lessons" },
                { value: bucket.readingHours, fill: "var(--accent)", opacity: 0.45, name: "Reading" },
                { value: bucket.tripsHours, fill: "var(--success)", opacity: 1, name: "Field Trips" },
                { value: bucket.activitiesHours, fill: "var(--warning)", opacity: 1, name: "Activities" },
              ].filter((s) => s.value > 0);

              let cursorY = baselineY;
              return (
                <g key={bucket.startISO}>
                  <title>
                    {`${bucket.label}: ${formatHoursLabel(bucket.totalHours)} total (Lessons ${formatHoursLabel(bucket.lessonsHours)}, Reading ${formatHoursLabel(bucket.readingHours)}, Trips ${formatHoursLabel(bucket.tripsHours)}, Activities ${formatHoursLabel(bucket.activitiesHours)})`}
                  </title>
                  {segments.map((seg, sIdx) => {
                    const h = Math.max(4, scaleY(seg.value) - (sIdx > 0 ? gap : 0));
                    const y = cursorY - h;
                    cursorY = y - gap;
                    return (
                      <rect
                        key={seg.name}
                        x={x}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={seg.fill}
                        opacity={bucket.isCurrentWeek ? seg.opacity : seg.opacity * 0.88}
                      />
                    );
                  })}
                  <text
                    x={x + barW / 2}
                    y="182"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={bucket.isCurrentWeek ? "600" : "400"}
                    fill={bucket.isCurrentWeek ? "var(--foreground)" : "var(--muted)"}
                  >
                    {bucket.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
