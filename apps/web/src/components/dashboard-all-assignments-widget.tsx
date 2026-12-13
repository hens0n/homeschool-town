"use client";

import { useState } from "react";
import type { ParentTakingListItem } from "@/server/assignments";

type TabKey = "completed" | "future" | "late";

export function DashboardAllAssignmentsWidget({
  completed,
  future,
  late,
}: {
  completed: ParentTakingListItem[];
  future: ParentTakingListItem[];
  late: ParentTakingListItem[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<TabKey>("completed");

  const rows =
    tab === "completed" ? completed : tab === "future" ? future : late;

  return (
    <section aria-labelledby="dashboard-all-assignments-heading" className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <h2
          id="dashboard-all-assignments-heading"
          className="text-lg font-semibold tracking-tight"
        >
          All Assignments
        </h2>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {expanded ? "Hide All Assignments" : "Show All Assignments"}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 space-y-3 rounded-lg border border-black/10 p-4 dark:border-white/15">
          <div
            role="tablist"
            aria-label="Dashboard assignment status"
            className="flex gap-2 border-b border-black/10 pb-2 text-sm dark:border-white/10"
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
                    ? "rounded-md bg-black/5 px-3 py-1 font-medium dark:bg-white/10"
                    : "rounded-md px-3 py-1 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                }
              >
                {item.label}
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">
              No assignments in this tab.
            </p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-black/10 text-xs text-black/60 dark:border-white/10 dark:text-white/60">
                <tr>
                  <th className="py-2 pr-3 font-medium">Assignment</th>
                  <th className="py-2 pr-3 font-medium">Student</th>
                  <th className="py-2 pr-3 font-medium">Course</th>
                  <th className="py-2 font-medium">Points</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 10).map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-black/5 last:border-0 dark:border-white/5"
                  >
                    <td className="py-2 pr-3">{row.title}</td>
                    <td className="py-2 pr-3">{row.studentName}</td>
                    <td className="py-2 pr-3">{row.courseTitle}</td>
                    <td className="py-2">
                      {row.pointsEarned != null && row.pointsPossible != null
                        ? `${row.pointsEarned} / ${row.pointsPossible}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : null}
    </section>
  );
}
