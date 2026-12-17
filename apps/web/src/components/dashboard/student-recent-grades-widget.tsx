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
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="recent-grades-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Recent Grades
        </h2>
        <Link
          href="/student/gradebook"
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Open Gradebook
        </Link>
      </div>

      {gradedItems.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No completed assignments yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5 text-sm">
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
                className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-2 last:border-0 last:pb-0 dark:border-white/5"
              >
                <div>
                  <p className="font-medium text-foreground">{item.title}</p>
                  <p className="text-xs text-black/60 dark:text-white/60">
                    {item.courseTitle}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-black/80 dark:text-white/80">
                    {hasScore
                      ? `${item.pointsEarned}/${item.pointsPossible} (${pct}%)`
                      : item.graded
                        ? "Graded"
                        : "Submitted"}
                  </span>
                  {item.reviewState === "review" ? (
                    <Link
                      href={`/assessment/review/${item.id}`}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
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
