"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteLessonAction } from "@/server/lesson-actions";

export function DeleteLessonButton({
  courseId,
  lessonId,
  lessonTitle,
}: {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleConfirm() {
    setError(null);
    startTransition(async () => {
      try {
        await deleteLessonAction({ courseId, lessonId });
        setOpen(false);
        router.push(`/courses/${courseId}`);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not delete lesson",
        );
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
      >
        Delete Lesson
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Delete Lesson"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-sm rounded-lg border border-border-strong bg-background p-6 shadow-lg">
            <h2 className="text-lg font-semibold tracking-tight">
              Delete Lesson
            </h2>
            <p className="mt-2 text-sm text-muted">
              Delete &ldquo;{lessonTitle}&rdquo; and its assignments? This
              cannot be undone.
            </p>
            {error ? (
              <p className="mt-2 text-sm text-danger">
                {error}
              </p>
            ) : null}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirm}
                className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
