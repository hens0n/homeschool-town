import Link from "next/link";
import type { ParentLessonListItem } from "@/server/courses";

type LessonsTableProps = {
  courseId: string;
  rows: ParentLessonListItem[];
};

function formatProgress(percent: number | null): string {
  return percent == null ? "—" : `${percent}%`;
}

export function LessonsTable({ courseId, rows }: LessonsTableProps) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">No lessons.</p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Lesson</th>
            <th className="px-4 py-3 font-medium">Progress</th>
            <th className="px-4 py-3 font-medium">Due</th>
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
                  href={`/courses/${courseId}/${row.id}`}
                  className="font-medium hover:underline"
                >
                  {row.title}
                </Link>
              </td>
              <td className="px-4 py-3">
                {formatProgress(row.progressPercent)}
              </td>
              <td className="px-4 py-3">{row.dueLabel ?? "—"}</td>
              <td className="px-4 py-3">
                <Link
                  href={`/courses/${courseId}/${row.id}`}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  View Lesson
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
