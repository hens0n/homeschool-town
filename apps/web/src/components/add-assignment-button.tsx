"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { GradeWeightCategory } from "@/domain/gradebook";
import { createLessonAssignmentAction } from "@/server/lesson-actions";

type AssignmentFlowOption = "EcontentTask" | "OnlineAssessment" | "Other";

type AddAssignmentButtonProps = {
  courseId: string;
  lessonId: string;
  weightCategories?: GradeWeightCategory[];
};

export function AddAssignmentButton({
  courseId,
  lessonId,
  weightCategories = [],
}: AddAssignmentButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [flow, setFlow] = useState<AssignmentFlowOption>("EcontentTask");
  const [weightCategory, setWeightCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle("");
    setFlow("EcontentTask");
    setWeightCategory("");
    setError(null);
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const created = await createLessonAssignmentAction({
          courseId,
          lessonId,
          title: title.trim(),
          flow,
          weightCategory: weightCategory || null,
        });
        setOpen(false);
        if (flow === "OnlineAssessment") {
          router.push(
            `/courses/${courseId}/${lessonId}/assessment/${created.assignmentId}`,
          );
          return;
        }
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not add assignment",
        );
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        Add Assignment
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Add Assignment"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Add Assignment
            </h2>
            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="add-assignment-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="add-assignment-title"
                  type="text"
                  required
                  placeholder="e.g., Chapter 1 Quiz"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="add-assignment-type"
                  className="block text-sm font-medium"
                >
                  Type
                </label>
                <select
                  id="add-assignment-type"
                  value={flow}
                  onChange={(e) =>
                    setFlow(e.target.value as AssignmentFlowOption)
                  }
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  <option value="EcontentTask">Task</option>
                  <option value="OnlineAssessment">Online Assessment</option>
                  <option value="Other">Other</option>
                </select>
                {flow === "OnlineAssessment" ? (
                  <p className="mt-1 text-xs text-black/55 dark:text-white/55">
                    After saving, you&apos;ll be taken to the question builder to
                    add prompts, choices, and answer keys.
                  </p>
                ) : null}
              </div>

              {weightCategories.length > 0 ? (
                <div>
                  <label
                    htmlFor="add-assignment-category"
                    className="block text-sm font-medium"
                  >
                    Grade Category
                  </label>
                  <select
                    id="add-assignment-category"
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

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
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
