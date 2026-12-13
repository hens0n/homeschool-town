import Link from "next/link";
import { canSkipGradebookTaking } from "@/domain/assignments";
import {
  canInlineEditGradebookRow,
  emptyGradebookTabMessage,
  formatGradebookDate,
  formatPossiblePoints,
  formatTakingScore,
  type GradeWeightCategory,
} from "@/domain/gradebook";
import type { GradebookTakingRow } from "@/server/gradebook";
import { skipTakingAction } from "@/server/skip-taking-action";

export function GradebookTakingsTable({
  rows,
  readOnly = false,
  gradeScale = "10-point",
  weightCategories,
  onCategoryChange,
  inlineDrafts,
  onInlineDraftChange,
}: {
  rows: GradebookTakingRow[];
  readOnly?: boolean;
  gradeScale?: string;
  weightCategories?: GradeWeightCategory[];
  onCategoryChange?: (assignmentId: string, category: string) => void;
  inlineDrafts?: Record<string, string>;
  onInlineDraftChange?: (takingId: string, value: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">
        {emptyGradebookTabMessage()}
      </p>
    );
  }

  const possiblePoints = rows.map((row) => formatPossiblePoints(row));
  const showPossiblePoints = possiblePoints.some((value) => value != null);
  const showInlinePoints =
    !readOnly &&
    onInlineDraftChange != null &&
    rows.some((row) => canInlineEditGradebookRow(row));

  return (
    <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
          <tr>
            <th className="px-4 py-3 font-medium">Assignment</th>
            {weightCategories && weightCategories.length > 0 ? (
              <th className="px-4 py-3 font-medium">Category</th>
            ) : null}
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Score</th>
            {showInlinePoints ? (
              <th className="px-4 py-3 font-medium">Points Earned</th>
            ) : null}
            {showPossiblePoints ? (
              <th className="px-4 py-3 font-medium">Possible Points</th>
            ) : null}
            {readOnly ? null : (
              <th className="px-4 py-3 font-medium">Action</th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={row.id}
              className="border-b border-black/5 last:border-0 dark:border-white/5"
            >
              <td className="px-4 py-3">
                {row.lessonHref ? (
                  <Link
                    href={row.lessonHref}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {row.title}
                  </Link>
                ) : (
                  row.title
                )}
              </td>
              {weightCategories && weightCategories.length > 0 ? (
                <td className="px-4 py-3">
                  {onCategoryChange ? (
                    <select
                      aria-label={`Category for ${row.title}`}
                      value={row.category}
                      onChange={(event) =>
                        onCategoryChange(row.assignmentId, event.target.value)
                      }
                      className="rounded-md border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                    >
                      {!weightCategories.some(
                        (c) =>
                          c.name.toLowerCase() === row.category.toLowerCase(),
                      ) ? (
                        <option value={row.category}>{row.category}</option>
                      ) : null}
                      {weightCategories.map((cat) => (
                        <option key={cat.name} value={cat.name}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    row.category
                  )}
                </td>
              ) : null}
              <td className="px-4 py-3">{formatGradebookDate(row.dueDate)}</td>
              <td className="px-4 py-3">
                {row.graded ? "Graded" : row.status}
              </td>
              <td className="px-4 py-3">
                {formatTakingScore(row, gradeScale)}
              </td>
              {showInlinePoints ? (
                <td className="px-4 py-3">
                  {canInlineEditGradebookRow(row) ? (
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      max={row.pointsPossible ?? undefined}
                      aria-label={`Points Earned for ${row.title}`}
                      value={
                        inlineDrafts?.[row.id] ??
                        (row.graded && row.pointsEarned != null
                          ? String(row.pointsEarned)
                          : "")
                      }
                      onChange={(event) =>
                        onInlineDraftChange?.(row.id, event.target.value)
                      }
                      className="w-20 rounded-md border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                    />
                  ) : (
                    <span className="text-black/40 dark:text-white/40">—</span>
                  )}
                </td>
              ) : null}
              {showPossiblePoints ? (
                <td className="px-4 py-3">{possiblePoints[index]}</td>
              ) : null}
              {readOnly ? null : (
                <td className="px-4 py-3">
                  <div className="flex gap-3">
                    {row.action ? (
                      <Link
                        href={row.action.href}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {row.action.label}
                      </Link>
                    ) : null}
                    {canSkipGradebookTaking(row) ? (
                      <form action={skipTakingAction.bind(null, row.id)}>
                        <button
                          type="submit"
                          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                        >
                          Skip
                        </button>
                      </form>
                    ) : null}
                    {row.editLessonHref ? (
                      <Link
                        href={row.editLessonHref}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Edit Lesson
                      </Link>
                    ) : null}
                    {!row.action &&
                    !canSkipGradebookTaking(row) &&
                    !row.editLessonHref ? (
                      <span className="text-black/40 dark:text-white/40">—</span>
                    ) : null}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
