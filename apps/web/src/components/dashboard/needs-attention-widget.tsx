import Link from "next/link";
import type { ParentAlert } from "@/domain/alerts";

export function NeedsAttentionWidget({
  alerts,
  lateAssignmentCount,
  assignmentsHref,
}: {
  alerts: ParentAlert[];
  lateAssignmentCount: number;
  assignmentsHref: string;
}) {
  const hasItems = alerts.length > 0 || lateAssignmentCount > 0;

  return (
    <section
      aria-labelledby="needs-attention-heading"
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="needs-attention-heading"
          className="text-base font-semibold tracking-tight"
        >
          Needs Attention
        </h2>
        <Link
          href="/alerts"
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          View Alerts
        </Link>
      </div>

      {!hasItems ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          All caught up! No pending alerts or late items.
        </p>
      ) : (
        <ul className="mt-4 space-y-2 text-sm">
          {alerts.slice(0, 5).map((alert) => {
            const isReview = alert.kind === "REVIEW";
            const isRenewal = alert.kind === "RENEWAL";
            const isHelp = alert.kind === "HELP";
            const rowBg =
              isRenewal || isHelp
                ? "bg-warning-soft/75 border-warning/25"
                : isReview
                  ? "bg-accent-soft/55 border-border"
                  : "bg-danger-soft/55 border-border";
            const dotClass =
              isRenewal || isHelp
                ? "bg-warning"
                : isReview
                  ? "bg-accent"
                  : "bg-danger";
            const badgeClass =
              isRenewal || isHelp
                ? "bg-warning-soft text-warning"
                : isReview
                  ? "bg-accent-soft text-accent"
                  : "bg-danger-soft text-danger";
            const actionLabel = isHelp
              ? "Help"
              : isRenewal
                ? "Budget"
                : isReview
                  ? "Review"
                  : "View Student";

            return (
              <li
                key={alert.id}
                className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 ${rowBg}`}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2 text-foreground">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`}
                  />
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${badgeClass}`}
                  >
                    {alert.kind}
                  </span>
                  <span className="truncate">{alert.pageMessage}</span>
                </span>
                <Link
                  href={alert.viewHref}
                  className="shrink-0 rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-accent ring-1 ring-border transition-colors hover:bg-accent-soft"
                >
                  {actionLabel}
                </Link>
              </li>
            );
          })}
          {lateAssignmentCount > 0 ? (
            <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-danger-soft/60 px-3.5 py-2.5">
              <span className="flex items-center gap-2.5 font-medium text-danger">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full bg-danger"
                />
                <span>
                  {lateAssignmentCount} late{" "}
                  {lateAssignmentCount === 1 ? "assignment" : "assignments"}
                </span>
              </span>
              <Link
                href={assignmentsHref}
                className="shrink-0 rounded-md bg-surface px-2.5 py-1 text-xs font-medium text-accent ring-1 ring-border transition-colors hover:bg-accent-soft"
              >
                Open Assignments
              </Link>
            </li>
          ) : null}
        </ul>
      )}
    </section>
  );
}
