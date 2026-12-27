"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  EditAssignmentModal,
  type EditAssignmentLessonOption,
} from "@/components/edit-assignment-modal";
import { formatExpectedDuration } from "@/domain/assignments";
import type { GradeWeightCategory, ReportPeriodDto } from "@/domain/gradebook";
import type { ParentLessonAssignmentItem } from "@/server/courses";
import {
  deleteLessonAssignmentAction,
  toggleStudentTaskAction,
} from "@/server/lesson-actions";

export function LessonAssignmentsTable({
  rows,
  shell,
  courseId,
  lessonId,
  lessons = [],
  reportPeriods = [],
  weightCategories = [],
}: {
  rows: ParentLessonAssignmentItem[];
  shell?: "parent" | "student";
  courseId?: string;
  lessonId?: string;
  lessons?: EditAssignmentLessonOption[];
  reportPeriods?: ReportPeriodDto[];
  weightCategories?: GradeWeightCategory[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<ParentLessonAssignmentItem | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">
        No assignments.
      </p>
    );
  }

  function handleDelete(assignmentId: string) {
    if (!courseId || !lessonId) return;
    setError(null);
    startTransition(async () => {
      try {
        await deleteLessonAssignmentAction({
          courseId,
          lessonId,
          assignmentId,
        });
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not delete assignment",
        );
      }
    });
  }

  function handleStudentToggle(takingId: string, completed: boolean) {
    if (!courseId || !lessonId) return;
    startTransition(async () => {
      await toggleStudentTaskAction({
        courseId,
        lessonId,
        takingId,
        completed,
      });
      router.refresh();
    });
  }

  const canManage = shell === "parent" && Boolean(courseId && lessonId);
  const showStudentCheck = shell === "student" && Boolean(courseId && lessonId);

  return (
    <>
      {error ? (
        <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}
      <div className="overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
            <tr>
              {showStudentCheck ? (
                <th className="w-12 px-4 py-3 font-medium">Done</th>
              ) : null}
              <th className="px-4 py-3 font-medium">Assignment</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const checkable =
                showStudentCheck &&
                row.takingId != null &&
                row.flow !== "OnlineAssessment";
              const isDone = row.status === "Done";
              const durationLabel = formatExpectedDuration(
                row.expectedDurationSeconds,
              );
              return (
                <tr
                  key={row.id}
                  className="border-b border-black/5 last:border-0 dark:border-white/5"
                >
                  {showStudentCheck ? (
                    <td className="px-4 py-3">
                      {checkable ? (
                        <input
                          type="checkbox"
                          aria-label={`Mark ${row.title} complete`}
                          checked={isDone}
                          disabled={isPending}
                          onChange={(event) =>
                            handleStudentToggle(
                              row.takingId!,
                              event.target.checked,
                            )
                          }
                        />
                      ) : (
                        <span className="text-black/40 dark:text-white/40">
                          —
                        </span>
                      )}
                    </td>
                  ) : null}
                  <td className="px-4 py-3">
                    <span>{row.title}</span>
                    {durationLabel ? (
                      <span className="ml-2 text-xs text-black/50 dark:text-white/50">
                        ({durationLabel})
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {canManage && row.flow === "OnlineAssessment" ? (
                        <Link
                          href={`/courses/${courseId}/${lessonId}/assessment/${row.id}`}
                          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                        >
                          Questions
                        </Link>
                      ) : null}
                      {row.action ? (
                        <Link
                          href={row.action.href}
                          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {row.action.label}
                        </Link>
                      ) : null}
                      {canManage ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setEditing(row)}
                            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDelete(row.id)}
                            className="font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                          >
                            Delete
                          </button>
                        </>
                      ) : null}
                      {!row.action && !canManage ? (
                        <span className="text-black/40 dark:text-white/40">
                          —
                        </span>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && courseId && lessonId ? (
        <EditAssignmentModal
          key={editing.id}
          assignment={editing}
          courseId={courseId}
          lessonId={lessonId}
          lessons={lessons}
          reportPeriods={reportPeriods}
          weightCategories={weightCategories}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}
