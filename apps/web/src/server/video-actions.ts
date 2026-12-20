"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import {
  recordLessonVideoProgress,
  type LessonVideoDto,
} from "@/server/video";

export async function recordLessonVideoProgressAction(input: {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  watchedDeltaSeconds: number;
}): Promise<{ ok: true; video: LessonVideoDto } | { ok: false; error: string }> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const updated = await recordLessonVideoProgress(
    input.lessonId,
    session.userId,
    {
      positionSeconds: input.positionSeconds,
      watchedDeltaSeconds: input.watchedDeltaSeconds,
    },
  );

  if (!updated) return { ok: false, error: "Lesson video not found" };

  revalidatePath(`/courses/${input.courseId}/${input.lessonId}`);
  revalidatePath("/reports");
  return { ok: true, video: updated };
}
