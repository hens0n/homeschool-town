import Link from "next/link";
import { formatLateLessonsLabel } from "@/domain/alerts";
import type { StudentCourseListItem } from "@/server/courses";

export type StudentCourseRow = StudentCourseListItem & {
  lateLessonCount?: number;
};

export function StudentCoursesTable({ rows }: { rows: StudentCourseRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted">No courses.</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border bg-black/[0.02] dark:bg-white/[0.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Course</th>
            <th className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const lateLabel = formatLateLessonsLabel(row.lateLessonCount ?? 0);
            return (
              <tr
                key={row.id}
                className="border-b border-border last:border-0"
              >
                <td className="px-4 py-3">
                  <span>{row.title}</span>
                  {lateLabel ? (
                    <Link
                      href={`/student/courses/${row.id}`}
                      className="ml-3 text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
                    >
                      {lateLabel}
                    </Link>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/student/courses/${row.id}`}
                    className="font-medium text-accent hover:underline"
                  >
                    Details
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
