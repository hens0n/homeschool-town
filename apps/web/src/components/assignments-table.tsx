import Link from "next/link";
import { emptyAssignmentsTabMessage } from "@/domain/assignments";
import type { ParentTakingListItem } from "@/server/assignments";
import { skipTakingAction } from "@/server/skip-taking-action";
import { unskipTakingAction } from "@/server/unskip-taking-action";

type AssignmentsTableProps = {
  rows: ParentTakingListItem[];
  editing?: boolean;
  draftPoints?: Record<string, string>;
  onChangePoints?: (takingId: string, value: string) => void;
  onOpenKey?: (takingId: string) => void;
};

export function AssignmentsTable({
  rows,
  editing = false,
  draftPoints = {},
  onChangePoints,
  onOpenKey,
}: AssignmentsTableProps) {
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
            <th className="px-4 py-3 font-medium">Title</th>
            <th className="px-4 py-3 font-medium">Student</th>
            <th className="px-4 py-3 font-medium">Course</th>
            {editing ? <th className="px-4 py-3 font-medium">Points</th> : null}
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
              <td className="px-4 py-3">{row.studentName}</td>
              <td className="px-4 py-3">{row.courseTitle}</td>
              {editing ? (
                <td className="px-4 py-3">
                  {row.pointsPossible != null && row.pointsPossible > 0 ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={row.pointsPossible}
                        step="any"
                        aria-label={`Points Earned for ${row.title}`}
                        value={
                          draftPoints[row.id] ??
                          (row.pointsEarned != null
                            ? String(row.pointsEarned)
                            : "")
                        }
                        onChange={(e) =>
                          onChangePoints?.(row.id, e.target.value)
                        }
                        className="w-20 rounded-md border border-black/15 bg-background px-2 py-1 text-sm dark:border-white/20"
                      />
                      <span className="text-black/60 dark:text-white/60">
                        / {row.pointsPossible}
                      </span>
                    </div>
                  ) : (
                    <span className="text-black/40 dark:text-white/40">—</span>
                  )}
                </td>
              ) : null}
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
                  {row.canSkip ? (
                    <form action={skipTakingAction.bind(null, row.id)}>
                      <button
                        type="submit"
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Skip
                      </button>
                    </form>
                  ) : null}
                  {row.canUnskip ? (
                    <form action={unskipTakingAction.bind(null, row.id)}>
                      <button
                        type="submit"
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        Unskip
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
                  {onOpenKey ? (
                    <button
                      type="button"
                      onClick={() => onOpenKey(row.id)}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Key
                    </button>
                  ) : null}
                  {!row.action &&
                  !row.canSkip &&
                  !row.canUnskip &&
                  !row.editLessonHref &&
                  !onOpenKey ? (
                    <span className="text-black/40 dark:text-white/40">—</span>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
