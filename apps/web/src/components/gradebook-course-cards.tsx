import Link from "next/link";
import { formatCurrentGrade } from "@/domain/gradebook";
import type { GradebookCourseCard } from "@/server/gradebook";

export function GradebookCourseCards({
  rows,
  hrefBase = "/gradebook",
  showStudentName = true,
}: {
  rows: GradebookCourseCard[];
  hrefBase?: string;
  showStudentName?: boolean;
}) {
  if (rows.length === 0) {
    return (
      <div className="ui-card px-6 py-10 text-center text-sm text-muted">
        No courses.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => {
        const titleId = `gradebook-course-${row.id}`;
        const pct = row.currentGradePercent;
        const gradeColor =
          pct == null
            ? "text-muted"
            : pct >= 80
              ? "text-success"
              : pct >= 60
                ? "text-accent"
                : "text-danger";

        return (
          <article
            key={row.id}
            aria-labelledby={titleId}
            className="ui-card flex flex-col overflow-hidden transition-all duration-150 hover:border-border-strong"
          >
            <div className="flex flex-1 flex-col gap-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="truncate text-lg font-semibold tracking-tight text-foreground"
                  >
                    {row.title}
                  </h2>
                  {showStudentName ? (
                    <p className="mt-0.5 text-sm text-muted">
                      {row.studentName}
                    </p>
                  ) : null}
                </div>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-4 w-4"
                  >
                    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
                  </svg>
                </span>
              </div>

              <div>
                <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
                  Current Grade
                </p>
                <p
                  className={`mt-1 text-3xl font-semibold tracking-tight tabular-nums ${gradeColor}`}
                >
                  {formatCurrentGrade(pct, row.gradeScale)}
                </p>
              </div>
            </div>

            <Link
              href={`${hrefBase}/${row.id}`}
              className="flex items-center justify-between border-t border-border bg-surface-muted/45 px-5 py-3 text-sm font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              <span>View Gradebook</span>
              <span aria-hidden="true">→</span>
            </Link>
          </article>
        );
      })}
    </div>
  );
}
