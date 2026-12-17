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
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="needs-attention-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Needs Attention
        </h2>
        <Link
          href="/alerts"
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          View Alerts
        </Link>
      </div>

      {!hasItems ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          All caught up! No pending alerts or late items.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {alerts.slice(0, 5).map((alert) => (
            <li
              key={alert.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-black/[0.03] px-3 py-2 dark:bg-white/[0.04]"
            >
              <span className="text-foreground">{alert.pageMessage}</span>
              <Link
                href={alert.viewHref}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {alert.kind === "REVIEW" ? "Review" : "View Student"}
              </Link>
            </li>
          ))}
          {lateAssignmentCount > 0 ? (
            <li className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-black/[0.03] px-3 py-2 dark:bg-white/[0.04]">
              <span className="text-red-600 dark:text-red-400">
                {lateAssignmentCount} late{" "}
                {lateAssignmentCount === 1 ? "assignment" : "assignments"}
              </span>
              <Link
                href={assignmentsHref}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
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
