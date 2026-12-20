import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { courses, lessonVideoProgress, lessons, users } from "@/db/schema";
import { resolvePrimaryStudentForCourse } from "@/server/course-enrollments";

export type LessonVideoDto = {
  lessonId: string;
  courseId: string;
  videoTitle: string;
  durationSeconds: number;
  watchCount: number;
  watchSeconds: number;
  highestCompletionPct: number;
  lastPositionSeconds: number;
};

async function resolveVideoContext(
  lessonId: string,
  viewerUserId: string,
): Promise<{
  lessonId: string;
  courseId: string;
  lessonTitle: string;
  videoTitle: string | null;
  videoDurationSeconds: number | null;
  targetStudentUserId: string | null;
} | null> {
  const [viewer] = await db
    .select({
      id: users.id,
      householdId: users.householdId,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, viewerUserId))
    .limit(1);
  if (!viewer) return null;

  const [row] = await db
    .select({
      lessonId: lessons.id,
      courseId: lessons.courseId,
      lessonTitle: lessons.title,
      videoTitle: lessons.videoTitle,
      videoDurationSeconds: lessons.videoDurationSeconds,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(
      and(
        eq(lessons.id, lessonId),
        eq(courses.householdId, viewer.householdId),
      ),
    )
    .limit(1);
  if (!row) return null;

  if (viewer.role === "student") {
    return { ...row, targetStudentUserId: viewer.id };
  }

  const primary = await resolvePrimaryStudentForCourse(
    viewer.householdId,
    row.courseId,
  );
  return { ...row, targetStudentUserId: primary?.studentUserId ?? null };
}

export async function getLessonVideoInfo(
  lessonId: string,
  viewerUserId: string,
): Promise<LessonVideoDto | null> {
  const row = await resolveVideoContext(lessonId, viewerUserId);
  if (!row) return null;

  const [progress] = row.targetStudentUserId
    ? await db
        .select()
        .from(lessonVideoProgress)
        .where(
          and(
            eq(lessonVideoProgress.lessonId, lessonId),
            eq(lessonVideoProgress.studentUserId, row.targetStudentUserId),
          ),
        )
        .limit(1)
    : [];

  return {
    lessonId: row.lessonId,
    courseId: row.courseId,
    videoTitle: row.videoTitle ?? `Watch Video — ${row.lessonTitle}`,
    durationSeconds: row.videoDurationSeconds ?? 600,
    watchCount: progress?.watchCount ?? 0,
    watchSeconds: progress?.watchSeconds ?? 0,
    highestCompletionPct: progress?.highestCompletionPct ?? 0,
    lastPositionSeconds: progress?.lastPositionSeconds ?? 0,
  };
}

export async function recordLessonVideoProgress(
  lessonId: string,
  viewerUserId: string,
  input: { positionSeconds: number; watchedDeltaSeconds: number },
): Promise<LessonVideoDto | null> {
  const row = await resolveVideoContext(lessonId, viewerUserId);
  if (!row) return null;

  const duration = Math.max(1, row.videoDurationSeconds ?? 600);
  const clampedPos = Math.max(0, Math.min(duration, input.positionSeconds));
  const delta = Math.max(0, input.watchedDeltaSeconds);
  const pct = Math.min(100, Math.round((clampedPos / duration) * 100));

  if (!row.targetStudentUserId) {
    return {
      lessonId: row.lessonId,
      courseId: row.courseId,
      videoTitle: row.videoTitle ?? `Watch Video — ${row.lessonTitle}`,
      durationSeconds: duration,
      watchCount: 0,
      watchSeconds: 0,
      highestCompletionPct: 0,
      lastPositionSeconds: clampedPos,
    };
  }

  const [existing] = await db
    .select()
    .from(lessonVideoProgress)
    .where(
      and(
        eq(lessonVideoProgress.lessonId, lessonId),
        eq(lessonVideoProgress.studentUserId, row.targetStudentUserId),
      ),
    )
    .limit(1);

  if (existing) {
    const nextWatchCount = existing.watchCount + 1;
    const nextWatchSeconds = existing.watchSeconds + delta;
    const nextHighest = Math.max(existing.highestCompletionPct, pct);
    await db
      .update(lessonVideoProgress)
      .set({
        watchCount: nextWatchCount,
        watchSeconds: nextWatchSeconds,
        highestCompletionPct: nextHighest,
        lastPositionSeconds: clampedPos,
        updatedAt: new Date(),
      })
      .where(eq(lessonVideoProgress.id, existing.id));

    return {
      lessonId: row.lessonId,
      courseId: row.courseId,
      videoTitle: row.videoTitle ?? `Watch Video — ${row.lessonTitle}`,
      durationSeconds: duration,
      watchCount: nextWatchCount,
      watchSeconds: nextWatchSeconds,
      highestCompletionPct: nextHighest,
      lastPositionSeconds: clampedPos,
    };
  }

  await db.insert(lessonVideoProgress).values({
    lessonId,
    studentUserId: row.targetStudentUserId,
    watchCount: 1,
    watchSeconds: delta,
    highestCompletionPct: pct,
    lastPositionSeconds: clampedPos,
  });

  return {
    lessonId: row.lessonId,
    courseId: row.courseId,
    videoTitle: row.videoTitle ?? `Watch Video — ${row.lessonTitle}`,
    durationSeconds: duration,
    watchCount: 1,
    watchSeconds: delta,
    highestCompletionPct: pct,
    lastPositionSeconds: clampedPos,
  };
}
