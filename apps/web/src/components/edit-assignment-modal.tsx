"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  combineDurationSeconds,
  isTakingCompleted,
  splitDurationSeconds,
} from "@/domain/assignments";
import type { GradeWeightCategory, ReportPeriodDto } from "@/domain/gradebook";
import type { ParentLessonAssignmentItem } from "@/server/courses";
import { updateLessonAssignmentAction } from "@/server/lesson-actions";

export type EditAssignmentLessonOption = {
  id: string;
  title: string;
  sortOrder: number;
};

type AssignmentFlowOption = "EcontentTask" | "OnlineAssessment" | "Other";

type EditAssignmentModalProps = {
  assignment: ParentLessonAssignmentItem;
  courseId: string;
  lessonId: string;
  lessons: EditAssignmentLessonOption[];
  reportPeriods: ReportPeriodDto[];
  weightCategories?: GradeWeightCategory[];
  onClose: () => void;
};

export function EditAssignmentModal({
  assignment,
  courseId,
  lessonId,
  lessons,
  reportPeriods,
  weightCategories = [],
  onClose,
}: EditAssignmentModalProps) {
  const router = useRouter();
  const initialDuration = splitDurationSeconds(
    assignment.expectedDurationSeconds,
  );
  const initialGradebookTitle = assignment.gradebookTitle ?? "";
  const initialSortOrder = String(assignment.sortOrder);
  const initialLessonId = assignment.lessonId || lessonId;
  const initialCompletedDate = assignment.completedDate ?? "";
  const completed = isTakingCompleted(assignment.status, assignment.graded);

  const [title, setTitle] = useState(assignment.title);
  const [gradebookTitle, setGradebookTitle] = useState(initialGradebookTitle);
  const [sortOrder, setSortOrder] = useState(initialSortOrder);
  const [minutes, setMinutes] = useState(initialDuration.minutes);
  const [seconds, setSeconds] = useState(initialDuration.seconds);
  const initialWeightCategory = assignment.weightCategory ?? "";
  const [flow, setFlow] = useState<AssignmentFlowOption>(assignment.flow);
  const [weightCategory, setWeightCategory] = useState(initialWeightCategory);
  const [targetLessonId, setTargetLessonId] = useState(initialLessonId);
  const [showReportPeriods, setShowReportPeriods] = useState(false);
  const [completedDate, setCompletedDate] = useState(initialCompletedDate);
  const [updateAllCompleted, setUpdateAllCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isDirty =
    title !== assignment.title ||
    gradebookTitle !== initialGradebookTitle ||
    sortOrder !== initialSortOrder ||
    minutes !== initialDuration.minutes ||
    seconds !== initialDuration.seconds ||
    flow !== assignment.flow ||
    weightCategory !== initialWeightCategory ||
    targetLessonId !== initialLessonId ||
    completedDate !== initialCompletedDate ||
    updateAllCompleted;

  const canBulkUpdateDates = completed && completedDate.trim() !== "";

  const lessonOptions: EditAssignmentLessonOption[] =
    lessons.length > 0
      ? lessons
      : [{ id: initialLessonId, title: "Current Lesson", sortOrder: 1 }];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Assignment title is required");
      return;
    }

    const parsedOrder = Number(sortOrder.trim());
    if (!Number.isInteger(parsedOrder) || parsedOrder < 1) {
      setError("Assignment Order must be a whole number of at least 1");
      return;
    }

    const duration = combineDurationSeconds(minutes, seconds);
    if (!duration.ok) {
      setError(duration.error);
      return;
    }

    setError(null);
    startTransition(async () => {
      try {
        await updateLessonAssignmentAction({
          courseId,
          lessonId,
          assignmentId: assignment.id,
          title: trimmedTitle,
          gradebookTitle: gradebookTitle.trim(),
          sortOrder: parsedOrder,
          expectedDurationSeconds: duration.value,
          flow,
          weightCategory: weightCategory || null,
          targetLessonId,
          completedDate: completed ? completedDate.trim() : undefined,
          updateAllCompletedInLesson: canBulkUpdateDates
            ? updateAllCompleted
            : false,
        });
        onClose();
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not update assignment",
        );
      }
    });
  }

  return (
    <div
      role="dialog"
      aria-label="Edit Assignment"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-black/15 bg-background shadow-lg dark:border-white/20">
        <div className="border-b border-black/10 bg-black/[0.02] px-6 py-4 dark:border-white/10 dark:bg-white/[0.04]">
          <h2 className="text-lg font-semibold tracking-tight">
            Edit Assignment
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="edit-assignment-title"
              className="block text-sm font-medium"
            >
              Assignment
            </label>
            <input
              id="edit-assignment-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>

          <div>
            <label
              htmlFor="edit-assignment-gradebook-title"
              className="block text-sm font-medium"
            >
              Assignment Gradebook Title
            </label>
            <input
              id="edit-assignment-gradebook-title"
              type="text"
              value={gradebookTitle}
              onChange={(e) => setGradebookTitle(e.target.value)}
              placeholder="Optional title shown in Gradebook"
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-assignment-order"
                className="block text-sm font-medium"
              >
                Assignment Order
              </label>
              <input
                id="edit-assignment-order"
                type="number"
                min={1}
                step={1}
                required
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              />
            </div>

            <div>
              <span className="block text-sm font-medium">
                Expected Time To Complete
              </span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <div>
                  <input
                    id="edit-assignment-minutes"
                    type="number"
                    min={0}
                    max={10000}
                    step={1}
                    aria-label="Expected Time Minutes"
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                  <label
                    htmlFor="edit-assignment-minutes"
                    className="mt-1 block text-xs italic text-black/60 dark:text-white/60"
                  >
                    minutes
                  </label>
                </div>
                <div>
                  <input
                    id="edit-assignment-seconds"
                    type="number"
                    min={0}
                    max={59}
                    step={1}
                    aria-label="Expected Time Seconds"
                    value={seconds}
                    onChange={(e) => setSeconds(e.target.value)}
                    className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                  <label
                    htmlFor="edit-assignment-seconds"
                    className="mt-1 block text-xs italic text-black/60 dark:text-white/60"
                  >
                    seconds
                  </label>
                </div>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-assignment-type"
              className="block text-sm font-medium"
            >
              Assignment Type (Default: Task)
            </label>
            <select
              id="edit-assignment-type"
              value={flow}
              onChange={(e) => setFlow(e.target.value as AssignmentFlowOption)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            >
              <option value="EcontentTask">Task</option>
              <option value="OnlineAssessment">Online Assessment</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {weightCategories.length > 0 ? (
            <div>
              <label
                htmlFor="edit-assignment-category"
                className="block text-sm font-medium"
              >
                Grade Category
              </label>
              <select
                id="edit-assignment-category"
                value={weightCategory}
                onChange={(e) => setWeightCategory(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              >
                <option value="">Auto (match from title)</option>
                {weightCategories.map((cat) => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name} ({cat.weight}%)
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label
              htmlFor="edit-assignment-lesson"
              className="block text-sm font-medium"
            >
              Lesson
            </label>
            <select
              id="edit-assignment-lesson"
              value={targetLessonId}
              onChange={(e) => setTargetLessonId(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            >
              {lessonOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.sortOrder} - {item.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="button"
              aria-expanded={showReportPeriods}
              onClick={() => setShowReportPeriods((prev) => !prev)}
              className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
            >
              {showReportPeriods
                ? "Hide Report Periods"
                : "Show Report Periods"}
            </button>

            {showReportPeriods ? (
              <div
                aria-label="Course Report Periods"
                className="mt-2 rounded-md border border-black/10 bg-black/[0.02] p-3 text-xs dark:border-white/15 dark:bg-white/[0.04]"
              >
                {reportPeriods.length === 0 ? (
                  <p className="text-black/60 dark:text-white/60">
                    No report periods configured.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {reportPeriods.map((period) => (
                      <li
                        key={period.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <span className="font-medium">{period.name}</span>
                        <span className="text-black/60 dark:text-white/60">
                          {period.startDate} – {period.endDate}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="edit-assignment-completed-date"
              className="block text-sm font-medium"
            >
              Completed Date
            </label>
            <input
              id="edit-assignment-completed-date"
              type="date"
              disabled={!completed}
              value={completedDate}
              onChange={(e) => {
                const next = e.target.value;
                setCompletedDate(next);
                if (!next.trim()) setUpdateAllCompleted(false);
              }}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/20"
            />
            {!completed ? (
              <p className="mt-1 text-xs text-black/60 dark:text-white/60">
                Complete assignment to set date
              </p>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <input
              id="edit-assignment-update-all-dates"
              type="checkbox"
              disabled={!canBulkUpdateDates}
              checked={canBulkUpdateDates && updateAllCompleted}
              onChange={(e) => setUpdateAllCompleted(e.target.checked)}
              className="h-4 w-4 rounded border-black/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/30"
            />
            <label
              htmlFor="edit-assignment-update-all-dates"
              className={
                canBulkUpdateDates
                  ? "text-sm"
                  : "text-sm text-black/50 dark:text-white/50"
              }
            >
              Update dates for all completed assignments in this lesson
            </label>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending || !isDirty}
              className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
