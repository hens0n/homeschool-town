"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateCourseStatusAction } from "@/server/course-actions";

export function CourseStatusButtons({
  courseId,
  status,
  hasAssignedStudent = true,
  hasEnrollments = false,
}: {
  courseId: string;
  status: string;
  hasAssignedStudent?: boolean;
  hasEnrollments?: boolean;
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

  // Per-enrollment rows already expose Mark Complete / Unassign controls.
  if (hasEnrollments) {
    return null;
  }

  const showMarkComplete = hasAssignedStudent && status !== "completed";
  const showUnassign = hasAssignedStudent && status !== "unassigned";
  const showReactivate = status !== "active";

  if (!showMarkComplete && !showUnassign && !showReactivate && !message) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showMarkComplete ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => setStatus("completed")}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          Mark Complete
        </button>
      ) : null}
      {showUnassign ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => setStatus("unassigned")}
          className="rounded-md border border-red-500/30 px-3 py-1.5 text-sm font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
        >
          Unassign Course
        </button>
      ) : null}
      {showReactivate ? (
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
