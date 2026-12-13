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
      <p className="text-sm text-black/60 dark:text-white/60">No courses.</p>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((row) => {
        const titleId = `gradebook-course-${row.id}`;
        return (
          <article
            key={row.id}
            aria-labelledby={titleId}
            className="flex flex-col gap-3 rounded-lg border border-black/10 p-4 dark:border-white/10"
          >
            <div>
              <h2 id={titleId} className="text-lg font-semibold">
                {row.title}
              </h2>
              {showStudentName ? (
                <p className="text-sm text-black/60 dark:text-white/60">
                  {row.studentName}
                </p>
              ) : null}
            </div>
            <div>
              <p className="text-sm text-black/60 dark:text-white/60">
                Current Grade
              </p>
              <p className="text-2xl font-semibold">
                {formatCurrentGrade(row.currentGradePercent, row.gradeScale)}
              </p>
            </div>
            <Link
              href={`${hrefBase}/${row.id}`}
              className="mt-auto text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              View Gradebook
            </Link>
          </article>
        );
      })}
    </div>
  );
}
