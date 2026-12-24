"use client";

import type { PlanMilestone } from "@/domain/high-school-planner";

type MilestonesTabProps = {
  studentName?: string;
  milestonesDraft: PlanMilestone[];
  onMilestonesDraftChange: (
    updater: PlanMilestone[] | ((prev: PlanMilestone[]) => PlanMilestone[]),
  ) => void;
  newMilestoneLabel: string;
  onNewMilestoneLabelChange: (value: string) => void;
  newMilestoneCategory: string;
  onNewMilestoneCategoryChange: (value: string) => void;
  isPending: boolean;
  onSaveMilestones: (nextMilestones: PlanMilestone[]) => void;
  onAddMilestone: (e: React.FormEvent) => void;
};

export function MilestonesTab({
  studentName,
  milestonesDraft,
  onMilestonesDraftChange,
  newMilestoneLabel,
  onNewMilestoneLabelChange,
  newMilestoneCategory,
  onNewMilestoneCategoryChange,
  isPending,
  onSaveMilestones,
  onAddMilestone,
}: MilestonesTabProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-black/10 p-4 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">
              Graduation Milestones ({studentName})
            </h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              Track non-credit checkpoints like ACT/SAT scores, Alabama CCR indicators, Civics exam, FAFSA, and service hours.
            </p>
          </div>
          <button
            type="button"
            disabled={isPending}
            onClick={() => onSaveMilestones(milestonesDraft)}
            className="rounded-md bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Save Milestones"}
          </button>
        </div>

        <div className="mt-4 divide-y divide-black/10 dark:divide-white/10">
          {milestonesDraft.map((item, idx) => (
            <div key={item.id} className="py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <label className="flex items-center gap-2.5 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={(e) => {
                      const next = milestonesDraft.map((m, i) =>
                        i === idx ? { ...m, completed: e.target.checked } : m,
                      );
                      onMilestonesDraftChange(next);
                    }}
                  />
                  <span
                    className={
                      item.completed
                        ? "line-through text-black/50 dark:text-white/50"
                        : ""
                    }
                  >
                    {item.label}
                  </span>
                  <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-normal text-black/60 dark:bg-white/10 dark:text-white/60">
                    {item.category}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const next = milestonesDraft.filter((_, i) => i !== idx);
                    onSaveMilestones(next);
                  }}
                  className="text-xs text-red-600 hover:underline dark:text-red-400"
                >
                  Remove
                </button>
              </div>

              <input
                type="text"
                placeholder="Add score, date, or notes…"
                value={item.notes}
                onChange={(e) => {
                  const val = e.target.value;
                  onMilestonesDraftChange((prev) =>
                    prev.map((m, i) => (i === idx ? { ...m, notes: val } : m)),
                  );
                }}
                className="mt-2 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-xs dark:border-white/15"
              />
            </div>
          ))}
        </div>

        <form
          onSubmit={onAddMilestone}
          className="mt-4 flex flex-wrap gap-2 border-t border-black/10 pt-4 dark:border-white/10"
        >
          <input
            type="text"
            placeholder="Add custom milestone (e.g. Dual Enrollment Orientation)"
            value={newMilestoneLabel}
            onChange={(e) => onNewMilestoneLabelChange(e.target.value)}
            className="flex-1 rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
          />
          <input
            type="text"
            placeholder="Category"
            value={newMilestoneCategory}
            onChange={(e) => onNewMilestoneCategoryChange(e.target.value)}
            className="w-36 rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
          >
            + Add Milestone
          </button>
        </form>
      </div>
    </div>
  );
}
