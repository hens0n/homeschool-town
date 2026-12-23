"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readSession } from "@/auth/session";
import {
  recordLessonVideoProgress,
  type LessonVideoDto,
} from "@/server/video";

const recordVideoProgressSchema = z.object({
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  positionSeconds: z.number().finite().min(0).max(86400 * 7),
  watchedDeltaSeconds: z.number().finite().min(0).max(86400),
});

export async function recordLessonVideoProgressAction(input: {
  courseId: string;
  lessonId: string;
  positionSeconds: number;
  watchedDeltaSeconds: number;
}): Promise<{ ok: true; video: LessonVideoDto } | { ok: false; error: string }> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const parsed = recordVideoProgressSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid video progress update" };
  }

  const updated = await recordLessonVideoProgress(
    parsed.data.lessonId,
    session.userId,
    {
      positionSeconds: parsed.data.positionSeconds,
      watchedDeltaSeconds: parsed.data.watchedDeltaSeconds,
    },
  );

  if (!updated) return { ok: false, error: "Lesson video not found" };

  revalidatePath(`/courses/${parsed.data.courseId}/${parsed.data.lessonId}`);
  revalidatePath("/reports");
  return { ok: true, video: updated };
}
