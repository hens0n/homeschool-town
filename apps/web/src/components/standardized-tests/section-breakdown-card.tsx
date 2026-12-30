import {
  formatScoreShort,
  type TestSectionScore,
} from "@/domain/standardized-tests";

type Props = {
  testLabel: string | null;
  testDate: string | null;
  compositeLabel: string | null;
  sections: TestSectionScore[];
  extraSections?: Array<{ name: string; score: number; maxScore: number }>;
  includeOnTranscript?: boolean;
  onToggleTranscript?: () => void;
  isPending?: boolean;
};

const BAR_COLORS = ["bg-accent", "bg-success", "bg-warning"] as const;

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

function formatDateReadable(iso: string | null): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = SHORT_MONTHS[monthIdx];
  return month ? `${month} ${day}, ${match[1]}` : iso;
}

function SectionBarRow({
  section,
  colorClass,
}: {
  section: { name: string; score: number; maxScore: number };
  colorClass: string;
}) {
  const safeMax = section.maxScore > 0 ? section.maxScore : 1;
  const pct = Math.max(0, Math.min(100, (section.score / safeMax) * 100));

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-medium text-foreground">
          {section.name}
        </span>
        <span className="shrink-0 font-semibold tabular-nums text-foreground">
          {formatScoreShort(section.score)}
          <span className="font-normal text-muted">
            {" "}
            / {formatScoreShort(section.maxScore)}
          </span>
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
        role="progressbar"
        aria-label={section.name}
        aria-valuenow={section.score}
        aria-valuemin={0}
        aria-valuemax={section.maxScore}
      >
        <div
          className={`h-2 rounded-full transition-all ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function SectionBreakdownCard({
  testLabel,
  testDate,
  compositeLabel,
  sections,
  extraSections = [],
  includeOnTranscript,
  onToggleTranscript,
  isPending = false,
}: Props) {
  const hasAnySections = sections.length > 0 || extraSections.length > 0;
  const formattedDate = formatDateReadable(testDate);
  const showFooter =
    onToggleTranscript !== undefined || includeOnTranscript !== undefined;

  return (
    <section className="ui-card flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">
              Section Breakdown
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              {testLabel
                ? formattedDate
                  ? `${testLabel} · ${formattedDate}`
                  : testLabel
                : "Latest scored exam details"}
            </p>
          </div>
          {compositeLabel ? (
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold tabular-nums text-accent">
              {compositeLabel}
            </span>
          ) : null}
        </div>

        {hasAnySections ? (
          <div className="mt-5 space-y-4">
            {sections.map((section, idx) => (
              <SectionBarRow
                key={`${section.name}-${idx}`}
                section={section}
                colorClass={BAR_COLORS[idx % BAR_COLORS.length]}
              />
            ))}

            {extraSections.length > 0 ? (
              <div
                className={
                  sections.length > 0
                    ? "space-y-4 border-t border-border pt-4"
                    : "space-y-4"
                }
              >
                {sections.length > 0 ? (
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                    Additional Sections
                  </p>
                ) : null}
                {extraSections.map((section, idx) => {
                  const colorIdx = (sections.length + idx) % BAR_COLORS.length;
                  return (
                    <SectionBarRow
                      key={`extra-${section.name}-${idx}`}
                      section={section}
                      colorClass={BAR_COLORS[colorIdx]}
                    />
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong bg-surface-muted px-5 py-8 text-center">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-muted"
            >
              <path
                d="M4 7h10M4 12h16M4 17h7"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
            <p className="mt-2 text-sm font-medium text-foreground">
              No section scores recorded
            </p>
            <p className="mt-1 max-w-xs text-xs text-muted">
              Add section scores (such as Reading &amp; Writing or Math) when
              logging an exam to view strengths here.
            </p>
          </div>
        )}
      </div>

      {showFooter ? (
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-3.5">
          <span className="text-xs font-medium text-muted">
            Include best scores on Official Transcript
          </span>
          {onToggleTranscript ? (
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(includeOnTranscript)}
              aria-label="Include best scores on Official Transcript"
              disabled={isPending}
              onClick={onToggleTranscript}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                includeOnTranscript
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border-strong bg-surface-muted text-muted hover:text-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  includeOnTranscript ? "bg-accent" : "bg-border-strong"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full transition-transform ${
                    includeOnTranscript
                      ? "translate-x-3.5 bg-accent-foreground"
                      : "translate-x-0.5 bg-surface"
                  }`}
                />
              </span>
              <span>
                {isPending
                  ? "Saving…"
                  : includeOnTranscript
                    ? "On"
                    : "Off"}
              </span>
            </button>
          ) : (
            <span
              className={
                includeOnTranscript
                  ? "shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success"
                  : "shrink-0 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-muted"
              }
            >
              {includeOnTranscript ? "Included" : "Not included"}
            </span>
          )}
        </div>
      ) : null}
    </section>
  );
}
