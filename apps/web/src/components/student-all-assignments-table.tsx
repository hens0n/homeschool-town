import Link from "next/link";
import { emptyAssignmentsTabMessage } from "@/domain/assignments";
import { formatGradebookDate, formatTakingScore } from "@/domain/gradebook";
import type { StudentAllAssignmentItem } from "@/server/student-assignments";

export function StudentAllAssignmentsTable({
  rows,
}: {
  rows: StudentAllAssignmentItem[];
}) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">
        {emptyAssignmentsTabMessage()}
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Assignment</th>
            <th className="px-4 py-3 font-medium">Course</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Score</th>
            <th className="px-4 py-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-b border-black/5 last:border-0 dark:border-white/5"
            >
              <td className="px-4 py-3">{row.title}</td>
              <td className="px-4 py-3">{row.courseTitle}</td>
              <td className="px-4 py-3">{formatGradebookDate(row.dueDate)}</td>
              <td className="px-4 py-3">
                {row.graded ? "Graded" : row.status}
              </td>
              <td className="px-4 py-3">{formatTakingScore(row)}</td>
              <td className="px-4 py-3">
                {row.reviewState === "review" ? (
                  <Link
                    href={`/assessment/review/${row.id}`}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Review
                  </Link>
                ) : row.reviewState === "pending" ? (
                  <span className="text-xs text-black/50 dark:text-white/50">
                    Pending Grade/Review
                  </span>
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
