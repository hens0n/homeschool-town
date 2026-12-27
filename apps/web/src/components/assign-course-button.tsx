"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  COURSE_COLORS,
  COURSE_GRADE_SCALES,
  getCourseColorMeta,
  type CourseGradeScale,
} from "@/domain/course-options";
import { createCourseAction } from "@/server/course-actions";

export function AssignCourseButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [color, setColor] = useState("blue");
  const [gradeScale, setGradeScale] = useState<CourseGradeScale>("10-point");
  const [error, setError] = useState<string | null>(null);
  const [createdCourse, setCreatedCourse] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle("");
    setColor("blue");
    setGradeScale("10-point");
    setError(null);
    setCreatedCourse(null);
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Title is required.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const created = await createCourseAction({
          title: trimmed,
          color,
          gradeScale,
        });
        setOpen(false);
        setCreatedCourse({ id: created.id, title: trimmed });
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not create course",
        );
      }
    });
  }

  const selectedColorMeta = getCourseColorMeta(color);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {createdCourse ? (
          <p
            role="status"
            className="text-sm text-emerald-700 dark:text-emerald-400"
          >
            Created <strong>{createdCourse.title}</strong>.{" "}
            <Link
              href={`/courses/${createdCourse.id}`}
              className="font-medium underline"
            >
              Add lessons &amp; enroll
            </Link>
          </p>
        ) : null}
        <button
          type="button"
          onClick={openDialog}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
        >
          Create Course
        </button>
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="Create Course"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Create Course
            </h2>
            <p className="mt-1 text-xs text-black/60 dark:text-white/60">
              Start with a reusable course template. You can add lessons and
              enroll students right after.
            </p>
            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="create-course-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="create-course-title"
                  type="text"
                  required
                  placeholder="e.g., Biology 101"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (error) setError(null);
                  }}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="create-course-color"
                    className="block text-sm font-medium"
                  >
                    Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 rounded-full ${selectedColorMeta.swatchClass}`}
                    />
                    <select
                      id="create-course-color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    >
                      {COURSE_COLORS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="create-course-grade-scale"
                    className="block text-sm font-medium"
                  >
                    Grade Scale
                  </label>
                  <select
                    id="create-course-grade-scale"
                    value={gradeScale}
                    onChange={(e) =>
                      setGradeScale(e.target.value as CourseGradeScale)
                    }
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {COURSE_GRADE_SCALES.map((scale) => (
                      <option key={scale.value} value={scale.value}>
                        {scale.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="text-sm text-red-600 dark:text-red-400"
                >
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
                  {isPending ? "Creating…" : "Create Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
