"use client";

import type { ToolKey } from "@/components/reschedule-tools/shared-fields";

const HUB_ITEMS: Array<{
  key: Exclude<ToolKey, "hub">;
  title: string;
  description: string;
  actionLabel: string;
}> = [
  {
    key: "catch_up",
    title: "Catch Up All Late Lessons",
    description:
      "Shift incomplete lessons before a target date forward to catch up.",
    actionLabel: "Catch Me Up",
  },
  {
    key: "shift_early",
    title: "Shift Lessons Completed Early",
    description:
      "Pull upcoming incomplete lessons earlier for selected courses.",
    actionLabel: "Shift Completed Lessons",
  },
  {
    key: "non_school_day",
    title: "Shift to a Non-School Day",
    description: "Move lessons from one date to a new school day.",
    actionLabel: "Create New School Day",
  },
  {
    key: "shift_course",
    title: "Shift Course Lessons",
    description:
      "Move a course’s lessons starting from a date to a new destination date.",
    actionLabel: "Shift Lessons",
  },
];

export function ToolHub({
  onSelectTool,
  onClose,
}: {
  onSelectTool: (tool: Exclude<ToolKey, "hub">) => void;
  onClose: () => void;
}) {
  return (
    <div className="mt-4 space-y-3">
      {HUB_ITEMS.map((item) => (
        <div
          key={item.key}
          className="flex items-center justify-between gap-3 rounded-md border border-black/10 p-3 dark:border-white/15"
        >
          <div>
            <p className="text-sm font-medium">{item.title}</p>
            <p className="text-xs text-black/60 dark:text-white/60">
              {item.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTool(item.key)}
            className="shrink-0 rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            {item.actionLabel}
          </button>
        </div>
      ))}

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
        >
          Close
        </button>
      </div>
    </div>
  );
}
