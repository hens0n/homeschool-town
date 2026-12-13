"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ParentLessonAssignmentItem } from "@/server/courses";
import {
  deleteLessonAssignmentAction,
  toggleStudentTaskAction,
  updateLessonAssignmentAction,
} from "@/server/lesson-actions";

export function LessonAssignmentsTable({
  rows,
  shell,
  courseId,
  lessonId,
}: {
  rows: ParentLessonAssignmentItem[];
  shell?: "parent" | "student";
  courseId?: string;
  lessonId?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<ParentLessonAssignmentItem | null>(
    null,
  );
  const [editTitle, setEditTitle] = useState("");
  const [editFlow, setEditFlow] = useState<
    "EcontentTask" | "OnlineAssessment" | "Other"
  >("EcontentTask");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (rows.length === 0) {
    return (
      <p className="text-sm text-black/60 dark:text-white/60">
        No assignments.
      </p>
    );
  }

  function openEdit(row: ParentLessonAssignmentItem) {
    setEditing(row);
    setEditTitle(row.title);
    setEditFlow(row.flow);
    setError(null);
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !courseId || !lessonId) return;
    if (!editTitle.trim()) {
      setError("Title is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await updateLessonAssignmentAction({
          courseId,
          lessonId,
          assignmentId: editing.id,
          title: editTitle.trim(),
          flow: editFlow,
        });
        setEditing(null);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not update assignment",
        );
      }
    });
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
                  <td className="px-4 py-3">{row.title}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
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
                            onClick={() => openEdit(row)}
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

      {editing ? (
        <div
          role="dialog"
          aria-label="Edit Assignment"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Edit Assignment
            </h2>
            <form onSubmit={handleEditSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="edit-assignment-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="edit-assignment-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="edit-assignment-type"
                  className="block text-sm font-medium"
                >
                  Type
                </label>
                <select
                  id="edit-assignment-type"
                  value={editFlow}
                  onChange={(e) =>
                    setEditFlow(
                      e.target.value as
                        | "EcontentTask"
                        | "OnlineAssessment"
                        | "Other",
                    )
                  }
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  <option value="EcontentTask">Task</option>
                  <option value="OnlineAssessment">Online Assessment</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
