import Link from "next/link";
import { getCourseColorMeta } from "@/domain/course-options";
import type { ParentCourseListItem } from "@/server/courses";

type CoursesTableProps = {
  rows: ParentCourseListItem[];
};

export function CoursesTable({ rows }: CoursesTableProps) {
  if (rows.length === 0) {
    return (
      <div className="ui-card px-6 py-10 text-center text-sm text-muted">
        No courses yet. Create your first course to get started.
      </div>
    );
  }

  return (
    <div className="ui-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/70 text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Course</th>
              <th className="px-4 py-3 font-semibold">Student</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-surface-muted/40"
              >
                <td className="px-4 py-3.5">
                  <Link
                    href={`/courses/${row.id}`}
                    className="inline-flex items-center gap-2.5 font-semibold text-foreground transition-colors hover:text-accent hover:underline"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-3 w-3 shrink-0 rounded-full ring-2 ring-black/5 dark:ring-white/10 ${getCourseColorMeta(row.color).swatchClass}`}
                    />
                    <span>{row.title}</span>
                  </Link>
                </td>
                <td className="px-4 py-3.5 text-muted">
                  {row.enrollmentsSummary ?? row.studentName ?? "Unassigned"}
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <Link
                      href={`/courses/${row.id}`}
                      className="inline-flex h-7 items-center rounded-md bg-accent-soft px-2.5 text-xs font-medium text-accent transition-colors hover:opacity-85"
                    >
                      Details
                    </Link>
                    <Link
                      href={`/courses/planner/${row.id}`}
                      className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                    >
                      Schedule
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
