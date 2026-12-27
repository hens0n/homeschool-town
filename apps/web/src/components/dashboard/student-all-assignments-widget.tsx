"use client";

import Link from "next/link";
import { useState } from "react";
import type { StudentAllAssignmentItem } from "@/server/student-assignments";

type TabKey = "completed" | "future" | "late";

export function StudentAllAssignmentsWidget({
  completed,
  future,
  late,
}: {
  completed: StudentAllAssignmentItem[];
  future: StudentAllAssignmentItem[];
  late: StudentAllAssignmentItem[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<TabKey>("completed");

  const rows =
    tab === "completed" ? completed : tab === "future" ? future : late;

  return (
    <section
      aria-labelledby="student-dashboard-all-assignments-heading"
      className="ui-card mt-6 p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="student-dashboard-all-assignments-heading"
          className="text-base font-semibold tracking-tight"
        >
          My Assignments
        </h2>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="ui-btn-secondary h-8 px-3 text-xs"
        >
          {expanded ? "Hide My Assignments" : "Show My Assignments"}
        </button>
      </div>

      {expanded ? (
        <div className="mt-4 space-y-3">
          <div
            role="tablist"
            aria-label="Student dashboard assignment status"
            className="inline-flex flex-wrap gap-1 rounded-lg bg-surface-muted p-1 text-xs"
          >
            {(
              [
                {
                  key: "completed",
                  label: `Completed (${completed.length})`,
                },
                { key: "future", label: `Future (${future.length})` },
                { key: "late", label: `Late (${late.length})` },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={tab === item.key}
                onClick={() => setTab(item.key)}
                className={
                  tab === item.key
                    ? "rounded-md bg-surface px-3 py-1.5 font-medium text-foreground shadow-xs"
                    : "rounded-md px-3 py-1.5 font-medium text-muted transition-colors hover:text-foreground"
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
              No assignments in this tab.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-muted/70 text-[11.5px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Assignment</th>
                    <th className="px-4 py-2.5 font-semibold">Course</th>
                    <th className="px-4 py-2.5 font-semibold">Due</th>
                    <th className="px-4 py-2.5 font-semibold">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, 10).map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-surface-muted/40"
                    >
                      <td className="px-4 py-2.5 font-medium text-foreground">
                        {row.reviewState === "review" ? (
                          <Link
                            href={`/assessment/review/${row.id}`}
                            className="text-accent hover:underline"
                          >
                            {row.title}
                          </Link>
                        ) : (
                          row.title
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-muted">
                        {row.courseTitle}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-muted">
                        {row.dueDate ?? "—"}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-foreground">
                        {row.pointsEarned != null && row.pointsPossible != null
                          ? `${row.pointsEarned} / ${row.pointsPossible}`
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
