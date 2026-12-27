"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Weekday } from "@/domain/course-options";
import {
  computeAutoScheduleDates,
  diffPlannerDrafts,
  formatCourseScheduleSummary,
  scheduleDaysToWeekdayNumbers,
  toPlannerDrafts,
  type PlannerLessonDraft,
  type PlannerLessonRow,
} from "@/domain/course-planner";
import { saveCoursePlanAction } from "@/server/course-actions";

const DEFAULT_WEEKDAYS: Weekday[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export function CoursePlannerWorkspace({
  courseId,
  enrollmentId,
  lessons,
  defaultStartDate,
  scheduleDays = DEFAULT_WEEKDAYS,
  lessonsPerDay = 1,
}: {
  courseId: string;
  enrollmentId?: string | null;
  lessons: PlannerLessonRow[];
  defaultStartDate: string;
  scheduleDays?: Weekday[];
  lessonsPerDay?: number;
}) {
  const router = useRouter();
  const initialDrafts = toPlannerDrafts(lessons);
  const [drafts, setDrafts] = useState<PlannerLessonDraft[]>(initialDrafts);
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updates = diffPlannerDrafts(initialDrafts, drafts);
  const hasChanges = updates.length > 0;
  const draftById = new Map(drafts.map((d) => [d.id, d]));

  function toggleIncluded(lessonId: string) {
    setStatusMessage(null);
    setDrafts((prev) =>
      prev.map((item) =>
        item.id === lessonId ? { ...item, included: !item.included } : item,
      ),
    );
  }

  function updateDate(lessonId: string, nextDate: string) {
    setStatusMessage(null);
    setDrafts((prev) =>
      prev.map((item) =>
        item.id === lessonId ? { ...item, dueDate: nextDate } : item,
      ),
    );
  }

  const effectiveDays =
    scheduleDays.length > 0 ? scheduleDays : DEFAULT_WEEKDAYS;
  const weekdayNums = scheduleDaysToWeekdayNumbers(effectiveDays);
  const scheduleSummary = formatCourseScheduleSummary(
    effectiveDays,
    lessonsPerDay,
  );
  const isDefaultSchedule =
    scheduleSummary === "Mon–Fri · 1/day";

  function handleAutoSchedule() {
    setStatusMessage(null);
    setError(null);
    setDrafts((prev) =>
      computeAutoScheduleDates(prev, startDate, weekdayNums, lessonsPerDay),
    );
  }

  function handleReset() {
    setStatusMessage(null);
    setError(null);
    setDrafts(
      initialDrafts.map((item) => ({
        ...item,
        included: true,
      })),
    );
  }

  function handleCancelChanges() {
    setStatusMessage(null);
    setError(null);
    setDrafts(initialDrafts);
  }

  function handleSave() {
    if (!hasChanges) return;
    setError(null);
    setStatusMessage(null);
    startTransition(async () => {
      try {
        await saveCoursePlanAction({
          courseId,
          enrollmentId: enrollmentId ?? undefined,
          updates,
        });
        setStatusMessage("Course plan saved.");
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not save course plan",
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border border-black/10 p-4 dark:border-white/15">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label
              htmlFor="planner-start-date"
              className="block text-xs font-medium text-black/60 dark:text-white/60"
            >
              Start Date
            </label>
            <input
              id="planner-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          <button
            type="button"
            onClick={handleAutoSchedule}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            {isDefaultSchedule
              ? "Auto-Schedule Weekdays"
              : `Auto-Schedule (${scheduleSummary})`}
          </button>
          <span className="text-xs text-black/55 dark:text-white/55">
            Schedule: {scheduleSummary}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={!hasChanges || isPending}
            onClick={handleCancelChanges}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
          >
            Cancel Changes
          </button>
          <button
            type="button"
            disabled={!hasChanges || isPending}
            onClick={handleSave}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
          >
            Save &amp; Reschedule
          </button>
        </div>
      </div>

      {statusMessage ? (
        <p className="text-sm text-green-700 dark:text-green-400">
          {statusMessage}
        </p>
      ) : null}

      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}

      {lessons.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No lessons in this course yet.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-black/55 dark:text-white/55">
            Unchecking <strong>Include</strong> skips a lesson from this
            schedule without deleting it.
          </p>
          <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                <th className="py-2 pr-3 font-medium">Include</th>
                <th className="py-2 pr-4 font-medium">Lesson</th>
                <th className="py-2 pr-4 font-medium">Due Date</th>
                <th className="py-2 font-medium">Progress</th>
              </tr>
            </thead>
            <tbody>
              {lessons.map((lesson) => {
                const draft = draftById.get(lesson.id);
                const included = draft?.included ?? !lesson.skipped;
                const dueDate = draft?.dueDate ?? lesson.dueDate ?? "";
                return (
                  <tr
                    key={lesson.id}
                    className={
                      included
                        ? "border-b border-black/5 dark:border-white/10"
                        : "border-b border-black/5 opacity-60 dark:border-white/10"
                    }
                  >
                    <td className="py-2 pr-3">
                      <input
                        type="checkbox"
                        aria-label={`Include ${lesson.title}`}
                        checked={included}
                        onChange={() => toggleIncluded(lesson.id)}
                      />
                    </td>
                    <td className="py-2 pr-4">
                      <Link
                        href={`/courses/${courseId}/${lesson.id}`}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {lesson.title}
                      </Link>
                      {lesson.dueLabel ? (
                        <span className="ml-2 text-xs text-black/50 dark:text-white/50">
                          {lesson.dueLabel}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2 pr-4">
                      <input
                        type="date"
                        aria-label={`Due date for ${lesson.title}`}
                        value={dueDate}
                        onChange={(e) => updateDate(lesson.id, e.target.value)}
                        className="rounded-md border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                      />
                    </td>
                    <td className="py-2">
                      {lesson.progressPercent != null
                        ? `${lesson.progressPercent}%`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
