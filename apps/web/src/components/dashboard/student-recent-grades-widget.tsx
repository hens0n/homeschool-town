import Link from "next/link";
import type { StudentAllAssignmentItem } from "@/server/student-assignments";

export function StudentRecentGradesWidget({
  completed,
}: {
  completed: StudentAllAssignmentItem[];
}) {
  const gradedItems = completed.slice(0, 5);

  return (
    <section
      aria-labelledby="recent-grades-heading"
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="recent-grades-heading"
          className="text-base font-semibold tracking-tight"
        >
          Recent Grades
        </h2>
        <Link
          href="/student/gradebook"
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          Open Gradebook
        </Link>
      </div>

      {gradedItems.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          No completed assignments yet.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border text-sm">
          {gradedItems.map((item) => {
            const hasScore =
              item.pointsEarned != null &&
              item.pointsPossible != null &&
              item.pointsPossible > 0;
            const pct = hasScore
              ? Math.round((item.pointsEarned! / item.pointsPossible!) * 100)
              : null;

            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="text-xs text-muted">{item.courseTitle}</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-foreground">
                    {hasScore
                      ? `${item.pointsEarned}/${item.pointsPossible} (${pct}%)`
                      : item.graded
                        ? "Graded"
                        : "Submitted"}
                  </span>
                  {item.reviewState === "review" ? (
                    <Link
                      href={`/assessment/review/${item.id}`}
                      className="rounded-md px-2 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
                    >
                      Review
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
