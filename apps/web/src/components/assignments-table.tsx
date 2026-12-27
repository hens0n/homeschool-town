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
      <div className="ui-card px-6 py-10 text-center text-sm text-muted">
        {emptyAssignmentsTabMessage()}
      </div>
    );
  }

  return (
    <div className="ui-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/70 text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Student</th>
              <th className="px-4 py-3 font-semibold">Course</th>
              {editing ? (
                <th className="px-4 py-3 font-semibold">Points</th>
              ) : null}
              <th className="px-4 py-3 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr
                key={row.id}
                className="transition-colors hover:bg-surface-muted/40"
              >
                <td className="px-4 py-3.5 font-medium text-foreground">
                  {row.title}
                </td>
                <td className="px-4 py-3.5 text-muted">{row.studentName}</td>
                <td className="px-4 py-3.5">
                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-foreground/85">
                    {row.courseTitle}
                  </span>
                </td>
                {editing ? (
                  <td className="px-4 py-3.5">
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
                          className="ui-input w-20 px-2 py-1 tabular-nums"
                        />
                        <span className="text-xs tabular-nums text-muted">
                          / {row.pointsPossible}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                ) : null}
                <td className="px-4 py-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.action ? (
                      <Link
                        href={row.action.href}
                        className="inline-flex h-7 items-center rounded-md bg-accent-soft px-2.5 text-xs font-medium text-accent transition-colors hover:opacity-85"
                      >
                        {row.action.label}
                      </Link>
                    ) : null}
                    {row.canSkip ? (
                      <form action={skipTakingAction.bind(null, row.id)}>
                        <button
                          type="submit"
                          className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                        >
                          Skip
                        </button>
                      </form>
                    ) : null}
                    {row.canUnskip ? (
                      <form action={unskipTakingAction.bind(null, row.id)}>
                        <button
                          type="submit"
                          className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                        >
                          Unskip
                        </button>
                      </form>
                    ) : null}
                    {row.editLessonHref ? (
                      <Link
                        href={row.editLessonHref}
                        className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                      >
                        Edit Lesson
                      </Link>
                    ) : null}
                    {onOpenKey ? (
                      <button
                        type="button"
                        onClick={() => onOpenKey(row.id)}
                        className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                      >
                        Key
                      </button>
                    ) : null}
                    {!row.action &&
                    !row.canSkip &&
                    !row.canUnskip &&
                    !row.editLessonHref &&
                    !onOpenKey ? (
                      <span className="text-muted">—</span>
                    ) : null}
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
