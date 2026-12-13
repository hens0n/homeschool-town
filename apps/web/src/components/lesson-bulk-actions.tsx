"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  completeLessonAssignmentsAction,
  toggleLessonSkippedAction,
} from "@/server/lesson-actions";

export function LessonBulkActions({
  courseId,
  lessonId,
  hasIncomplete,
  allSkipped,
  hasAssignments,
}: {
  courseId: string;
  lessonId: string;
  hasIncomplete: boolean;
  allSkipped: boolean;
  hasAssignments: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  if (!hasAssignments) return null;

  return (
    <>
      {hasIncomplete ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            startTransition(async () => {
              await completeLessonAssignmentsAction(courseId, lessonId);
              router.refresh();
            });
          }}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          Mark All Complete
        </button>
      ) : null}
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            await toggleLessonSkippedAction(courseId, lessonId, !allSkipped);
            router.refresh();
          });
        }}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
      >
        {allSkipped ? "Unskip Lesson" : "Skip Lesson"}
      </button>
    </>
  );
}
