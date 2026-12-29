"use client";

import Link from "next/link";
import type { PlanMilestone } from "@/domain/high-school-planner";
import type { computeServiceHoursProgress } from "@/domain/transcript-activities";

type ServiceProgress = ReturnType<typeof computeServiceHoursProgress>;

type MilestonesTabProps = {
  studentName?: string;
  studentId: string;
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
  serviceProgress: ServiceProgress;
  totalActivityHours: number;
  honorsCount: number;
  serviceTargetInput: string;
  onServiceTargetInputChange: (value: string) => void;
  onSaveServiceTarget: () => void;
  serviceLogUrl: string;
};

export function MilestonesTab({
  studentName,
  studentId,
  milestonesDraft,
  onMilestonesDraftChange,
  newMilestoneLabel,
  onNewMilestoneLabelChange,
  newMilestoneCategory,
  onNewMilestoneCategoryChange,
  isPending,
  onSaveMilestones,
  onAddMilestone,
  serviceProgress,
  totalActivityHours,
  honorsCount,
  serviceTargetInput,
  onServiceTargetInputChange,
  onSaveServiceTarget,
  serviceLogUrl,
}: MilestonesTabProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-black/10 p-4 dark:border-white/10">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Community Service, Activities &amp; Honors ({studentName})
            </h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              Synced automatically from Logs &amp; Hours and reflected on the official 4-year transcript.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href={`/logs?student=${studentId}&tab=activities`}
              className="rounded-md border border-black/15 px-2.5 py-1.5 font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              Manage Activities
            </Link>
            <Link
              href={`/logs?student=${studentId}&tab=honors`}
              className="rounded-md border border-black/15 px-2.5 py-1.5 font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              Honors &amp; Awards ({honorsCount})
            </Link>
            <Link
              href={serviceLogUrl}
              className="rounded-md bg-blue-600 px-2.5 py-1.5 font-medium text-white hover:bg-blue-700"
            >
              Printable Service Log
            </Link>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-black/10 p-3 dark:border-white/10">
            <div className="text-xs text-black/60 dark:text-white/60">
              Volunteer / Service Hours
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {serviceProgress.loggedHours}h
              {serviceProgress.targetHours != null ? (
                <span className="text-sm font-normal text-black/55 dark:text-white/55">
                  {" "}
                  / {serviceProgress.targetHours}h
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
              {serviceProgress.verifiedHours}h verified
            </div>
            {serviceProgress.percentComplete != null ? (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                <div
                  className={
                    serviceProgress.met
                      ? "h-full rounded-full bg-emerald-500"
                      : "h-full rounded-full bg-blue-500"
                  }
                  style={{ width: `${serviceProgress.percentComplete}%` }}
                />
              </div>
            ) : null}
          </div>

          <div className="rounded-md border border-black/10 p-3 dark:border-white/10">
            <div className="text-xs text-black/60 dark:text-white/60">
              Total Activities &amp; Service
            </div>
            <div className="mt-1 text-xl font-semibold tabular-nums">
              {totalActivityHours}h
            </div>
            <div className="mt-0.5 text-xs text-black/55 dark:text-white/55">
              {honorsCount} honors / awards recorded
            </div>
          </div>

          <div className="rounded-md border border-black/10 p-3 dark:border-white/10">
            <label
              htmlFor="service-hours-target"
              className="block text-xs text-black/60 dark:text-white/60"
            >
              Graduation Service Goal (hours)
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="service-hours-target"
                type="number"
                min="0"
                max="5000"
                step="1"
                placeholder="e.g. 40"
                value={serviceTargetInput}
                onChange={(e) => onServiceTargetInputChange(e.target.value)}
                className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1 text-sm dark:border-white/15"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={onSaveServiceTarget}
                className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </section>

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
