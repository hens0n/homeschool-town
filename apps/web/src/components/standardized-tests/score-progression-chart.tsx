import { formatScoreShort } from "@/domain/standardized-tests";

export type ScoreProgressionPoint = {
  label: string;
  testDate: string;
  score: number;
  maxScore: number;
  examType: string;
};

type Props = {
  studentName: string;
  progression: ScoreProgressionPoint[];
  targetScore: number | null;
  milestoneLinked?: boolean;
};

const VIEW_W = 600;
const VIEW_H = 196;
const PAD_LEFT = 54;
const PAD_RIGHT = 28;
const PAD_TOP = 26;
const PAD_BOTTOM = 44;
const PLOT_W = VIEW_W - PAD_LEFT - PAD_RIGHT;
const PLOT_H = VIEW_H - PAD_TOP - PAD_BOTTOM;
const PLOT_BOTTOM = PAD_TOP + PLOT_H;
const INNER_X = 34;

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatShortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const monthIdx = Number(match[2]) - 1;
  const shortYear = match[1].slice(2);
  const month = SHORT_MONTHS[monthIdx];
  return month ? `${month} '${shortYear}` : iso;
}

function truncateLabel(text: string, maxLen = 16): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, maxLen - 1).trimEnd()}…`;
}

function formatTick(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function computeScale(scores: number[], maxCap: number): {
  yMin: number;
  yMax: number;
  ticks: number[];
} {
  const rawMin = Math.min(...scores);
  const rawMax = Math.max(...scores);
  const baseSpan = maxCap <= 10 ? 2 : maxCap <= 50 ? 6 : 120;
  const span = Math.max(rawMax - rawMin, baseSpan);

  let step: number;
  if (maxCap <= 10) {
    step = 1;
  } else if (maxCap <= 50) {
    step = span <= 16 ? 4 : 5;
  } else if (span <= 220) {
    step = 50;
  } else if (span <= 520) {
    step = 100;
  } else {
    step = 200;
  }

  let yMin = Math.max(0, Math.floor((rawMin - span * 0.18) / step) * step);
  let yMax = Math.ceil((rawMax + span * 0.24) / step) * step;

  if (yMax <= yMin) {
    yMax = yMin + step * 3;
  }
  if (yMax > maxCap && rawMax <= maxCap && maxCap - rawMax >= span * 0.05) {
    yMax = Math.ceil(maxCap / step) * step;
  }

  // Keep gridlines between 3 and 5 ticks for clean visual density.
  while ((yMax - yMin) / step > 5) {
    step *= 2;
    yMin = Math.max(0, Math.floor(yMin / step) * step);
    yMax = Math.ceil(yMax / step) * step;
  }

  const ticks: number[] = [];
  for (let v = yMin; v <= yMax + 0.0001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  if (ticks[ticks.length - 1] !== yMax) {
    ticks.push(yMax);
  }

  return { yMin, yMax, ticks };
}

export function ScoreProgressionChart({
  studentName,
  progression,
  targetScore,
  milestoneLinked = false,
}: Props) {
  const validTarget =
    targetScore != null && Number.isFinite(targetScore) && targetScore > 0
      ? targetScore
      : null;

  const scoreDelta =
    progression.length >= 2
      ? Math.round(
          (progression[progression.length - 1].score - progression[0].score) *
            10,
        ) / 10
      : null;

  let chartBody = null;

  if (progression.length === 0) {
    chartBody = (
      <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-muted px-6 py-10 text-center">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-muted"
        >
          <path
            d="M4 18V6M4 18h16M7 14l3.5-3.5L14 13l5-5"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="mt-2.5 text-sm font-medium text-foreground">
          No SAT or PSAT scores logged yet
        </p>
        <p className="mt-1 max-w-sm text-xs text-muted">
          Record {studentName}&apos;s first PSAT or SAT exam to visualize score
          growth and track progress toward your college goal.
        </p>
      </div>
    );
  } else {
    const allValues = progression.map((p) => p.score);
    if (validTarget != null) {
      allValues.push(validTarget);
    }
    const maxCap = Math.max(
      ...progression.map((p) => p.maxScore),
      validTarget ?? 0,
      ...allValues,
    );

    const { yMin, yMax, ticks } = computeScale(allValues, maxCap);
    const yRange = Math.max(1, yMax - yMin);
    const yFor = (val: number) =>
      PAD_TOP + PLOT_H - ((val - yMin) / yRange) * PLOT_H;

    const xFor = (idx: number) => {
      if (progression.length === 1) {
        return PAD_LEFT + PLOT_W / 2;
      }
      const usableW = PLOT_W - INNER_X * 2;
      return PAD_LEFT + INNER_X + (idx / (progression.length - 1)) * usableW;
    };

    const points = progression.map((item, idx) => ({
      ...item,
      x: xFor(idx),
      y: yFor(item.score),
    }));

    const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");
    const targetY = validTarget != null ? yFor(validTarget) : null;
    const targetLabel =
      validTarget != null
        ? `College Goal Target: ${formatScoreShort(validTarget)}`
        : null;
    const targetLabelY =
      targetY != null ? Math.max(14, targetY - 6) : null;

    chartBody = (
      <div className="mt-4 w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="h-auto w-full min-w-[420px]"
          role="img"
          aria-label={`${studentName}'s standardized test score progression chart`}
        >
          {/* Horizontal dashed gridlines & Y ticks */}
          {ticks.map((tick) => {
            const y = yFor(tick);
            const isBaseline = tick === yMin;
            return (
              <g key={tick}>
                <line
                  x1={PAD_LEFT}
                  x2={VIEW_W - PAD_RIGHT}
                  y1={y}
                  y2={y}
                  stroke={isBaseline ? "var(--border-strong)" : "var(--border)"}
                  strokeWidth={1}
                  strokeDasharray={isBaseline ? undefined : "4 4"}
                />
                <text
                  x={PAD_LEFT - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="var(--muted)"
                  fontSize="10"
                  fontWeight="500"
                >
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}

          {/* Optional dashed goal target line */}
          {targetY != null && targetLabel != null && targetLabelY != null ? (
            <g>
              <line
                x1={PAD_LEFT}
                x2={VIEW_W - PAD_RIGHT}
                y1={targetY}
                y2={targetY}
                stroke="var(--success)"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={PAD_LEFT + 6}
                y={targetLabelY}
                textAnchor="start"
                fill="var(--success)"
                fontSize="10"
                fontWeight="600"
                paintOrder="stroke"
                stroke="var(--surface)"
                strokeWidth={3}
                strokeLinejoin="round"
              >
                {targetLabel}
              </text>
            </g>
          ) : null}

          {/* Connected score progression line */}
          {points.length >= 2 ? (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Data points, value labels, and X-axis annotations */}
          {points.map((pt, idx) => {
            const nearLeftTargetLabel =
              targetLabelY != null &&
              pt.x < PAD_LEFT + 195 &&
              Math.abs(pt.y - targetLabelY) < 22;
            const scoreLabelY = nearLeftTargetLabel
              ? Math.min(PLOT_BOTTOM - 6, pt.y + 18)
              : Math.max(12, pt.y - 11);

            return (
              <g key={`${pt.testDate}-${pt.label}-${idx}`}>
                <title>
                  {pt.label}: {formatScoreShort(pt.score, pt.maxScore)} on{" "}
                  {pt.testDate}
                </title>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={4.5}
                  fill="var(--surface)"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                />
                <text
                  x={pt.x}
                  y={scoreLabelY}
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize="11"
                  fontWeight="600"
                  paintOrder="stroke"
                  stroke="var(--surface)"
                  strokeWidth={3}
                  strokeLinejoin="round"
                >
                  {formatScoreShort(pt.score)}
                </text>
                <text
                  x={pt.x}
                  y={PLOT_BOTTOM + 16}
                  textAnchor="middle"
                  fill="var(--foreground)"
                  fontSize="10"
                  fontWeight="500"
                >
                  {formatShortDate(pt.testDate)}
                </text>
                <text
                  x={pt.x}
                  y={PLOT_BOTTOM + 30}
                  textAnchor="middle"
                  fill="var(--muted)"
                  fontSize="9.5"
                >
                  {truncateLabel(pt.label)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  return (
    <section className="ui-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Score Progression
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            {studentName}&apos;s SAT / PSAT trajectory over time
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {scoreDelta != null ? (
            <span
              className={
                scoreDelta >= 0
                  ? "rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent"
                  : "rounded-full bg-warning-soft px-2.5 py-0.5 text-xs font-semibold text-warning"
              }
            >
              {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts overall
            </span>
          ) : null}
          {milestoneLinked ? (
            <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
              Goal milestone linked
            </span>
          ) : null}
        </div>
      </div>
      {chartBody}
    </section>
  );
}
