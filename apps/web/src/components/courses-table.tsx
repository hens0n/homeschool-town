import Link from "next/link";
import { getCourseColorMeta } from "@/domain/course-options";
import type { ParentCourseListItem } from "@/server/courses";

type CoursesTableProps = {
  rows: ParentCourseListItem[];
};

export function CoursesTable({ rows }: CoursesTableProps) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">No courses.</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Course</th>
            <th className="px-4 py-3 font-medium">Student</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-black/5 last:border-0 dark:border-white/5"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/courses/${row.id}`}
                  className="inline-flex items-center gap-2 font-medium hover:underline"
                >
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${getCourseColorMeta(row.color).swatchClass}`}
                  />
                  <span>{row.title}</span>
                </Link>
              </td>
              <td className="px-4 py-3">
                {row.enrollmentsSummary ?? row.studentName ?? "Unassigned"}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/courses/${row.id}`}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Details
                  </Link>
                  <Link
                    href={`/courses/planner/${row.id}`}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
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
  );
}
