"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createLessonAction } from "@/server/lesson-actions";

export function AddLessonButton({
  courseId,
  label = "Add Lesson",
  variant = "secondary",
}: {
  courseId: string;
  label?: string;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [overview, setOverview] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle("");
    setOverview("");
    setError(null);
    setSavedMessage(null);
    setOpen(true);
  }

  function submitLesson(keepOpen: boolean) {
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Title is required.");
      return;
    }
    setError(null);
    setSavedMessage(null);
    startTransition(async () => {
      try {
        await createLessonAction({
          courseId,
          title: trimmed,
          dueDate: "",
          overview,
        });
        router.refresh();
        if (keepOpen) {
          setTitle("");
          setOverview("");
          setSavedMessage(`Added "${trimmed}". Ready for the next lesson.`);
        } else {
          setOpen(false);
        }
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not add lesson",
        );
      }
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitLesson(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={
          variant === "primary"
            ? "rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
            : "rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
        }
      >
        {label}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Add Lesson"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Add Lesson
            </h2>
            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="add-lesson-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="add-lesson-title"
                  type="text"
                  required
                  placeholder="e.g., Lesson 1: Cell Structure"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="add-lesson-overview"
                  className="block text-sm font-medium"
                >
                  Lesson Details
                </label>
                <textarea
                  id="add-lesson-overview"
                  rows={3}
                  placeholder="Optional readings, goals, or instructions"
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              {savedMessage ? (
                <p
                  role="status"
                  className="text-sm text-emerald-700 dark:text-emerald-400"
                >
                  {savedMessage}
                </p>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="text-sm text-red-600 dark:text-red-400"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => submitLesson(true)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Save &amp; Add Another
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
