"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateCourseStatusAction } from "@/server/course-actions";

export function CourseStatusButtons({
  courseId,
  status,
}: {
  courseId: string;
  status: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function setStatus(next: "active" | "completed" | "unassigned") {
    setMessage(null);
    startTransition(async () => {
      const res = await updateCourseStatusAction(courseId, next);
      if (!res.ok) {
        setMessage(res.error);
        return;
      }
      setMessage(
        next === "completed"
          ? "Course marked complete."
          : next === "unassigned"
            ? "Course unassigned."
            : "Course reactivated.",
      );
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "completed" ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => setStatus("completed")}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          Mark Complete
        </button>
      ) : null}
      {status !== "unassigned" ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => setStatus("unassigned")}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          Unassign Course
        </button>
      ) : null}
      {status !== "active" ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => setStatus("active")}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          Reactivate Course
        </button>
      ) : null}
      {message ? (
        <span
          role="status"
          className="text-xs text-black/60 dark:text-white/60"
        >
          {message}
        </span>
      ) : null}
    </div>
  );
}
