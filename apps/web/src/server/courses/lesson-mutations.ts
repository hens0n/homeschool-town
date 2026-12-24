import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  lessonSchedules,
  lessons,
  notes,
} from "@/db/schema";
import type { PlannerLessonUpdate } from "@/domain/course-planner";
import { selectTakingIdsForSkipChange } from "@/domain/courses";
import { deleteAssignmentsCascade } from "@/server/courses/assignment-mutations";
import {
  getCourseForParent,
  getLessonForParent,
  listEnrollmentsForCourse,
} from "@/server/courses/queries";

export async function updateLessonForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  input: {
    title: string;
    dueDate: string | null;
    overview: string | null;
  },
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  await db.transaction(async (tx) => {
    await tx
      .update(lessons)
      .set({
        title,
        dueDate: input.dueDate,
        overview: input.overview,
      })
      .where(and(eq(lessons.id, lessonId), eq(lessons.courseId, courseId)));

    await tx
      .update(lessonSchedules)
      .set({ dueDate: input.dueDate })
      .where(eq(lessonSchedules.lessonId, lessonId));
  });

  return true;
}

export async function createLessonForParent(
  parentUserId: string,
  courseId: string,
  input: {
    title: string;
    dueDate: string | null;
    overview: string | null;
  },
): Promise<{ id: string } | null> {
  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const existing = await db
    .select({ sortOrder: lessons.sortOrder })
    .from(lessons)
    .where(eq(lessons.courseId, course.id));

  const nextOrder =
    existing.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;

  const [created] = await db
    .insert(lessons)
    .values({
      courseId: course.id,
      title,
      sortOrder: nextOrder,
      dueLabel: `Day ${nextOrder}`,
      dueDate: input.dueDate,
      overview: input.overview,
    })
    .returning({ id: lessons.id });

  const existingEnrollments = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .where(eq(courseEnrollments.courseId, course.id));

  if (existingEnrollments.length > 0) {
    await db.insert(lessonSchedules).values(
      existingEnrollments.map((enrollment) => ({
        enrollmentId: enrollment.id,
        lessonId: created.id,
        dueDate: input.dueDate,
        skipped: false,
      })),
    );
  }

  return { id: created.id };
}

export async function saveCoursePlanForParent(
  parentUserId: string,
  courseId: string,
  updates: PlannerLessonUpdate[],
  enrollmentId?: string | null,
): Promise<{ updatedCount: number }> {
  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) throw new Error("Course not found");
  if (updates.length === 0) return { updatedCount: 0 };

  const enrollments = await listEnrollmentsForCourse(parentUserId, courseId);
  const selectedEnrollment = enrollmentId
    ? enrollments.find((e) => e.id === enrollmentId) ?? null
    : enrollments[0] ?? null;

  const courseLessons = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.courseId, course.id));
  const validIds = new Set(courseLessons.map((row) => row.id));
  const validUpdates = updates.filter((u) => validIds.has(u.lessonId));
  if (validUpdates.length === 0) return { updatedCount: 0 };

  const targetLessonIds = [...new Set(validUpdates.map((u) => u.lessonId))];

  await db.transaction(async (tx) => {
    const [existingSchedules, allTakings] = await Promise.all([
      selectedEnrollment
        ? tx
            .select({
              id: lessonSchedules.id,
              lessonId: lessonSchedules.lessonId,
            })
            .from(lessonSchedules)
            .where(
              and(
                eq(lessonSchedules.enrollmentId, selectedEnrollment.id),
                inArray(lessonSchedules.lessonId, targetLessonIds),
              ),
            )
        : Promise.resolve([]),
      tx
        .select({
          id: assignmentTakings.id,
          lessonId: assignments.lessonId,
          status: assignmentTakings.status,
          graded: assignmentTakings.graded,
        })
        .from(assignmentTakings)
        .innerJoin(
          assignments,
          eq(assignmentTakings.assignmentId, assignments.id),
        )
        .where(
          selectedEnrollment
            ? and(
                inArray(assignments.lessonId, targetLessonIds),
                eq(
                  assignmentTakings.studentUserId,
                  selectedEnrollment.studentUserId,
                ),
              )
            : inArray(assignments.lessonId, targetLessonIds),
        ),
    ]);

    const scheduleByLesson = new Map(
      existingSchedules.map((row) => [row.lessonId, row.id]),
    );
    const takingsByLesson = new Map<
      string,
      Array<{ id: string; status: string; graded: boolean }>
    >();
    for (const row of allTakings) {
      if (!row.lessonId) continue;
      const list = takingsByLesson.get(row.lessonId) ?? [];
      list.push({ id: row.id, status: row.status, graded: row.graded });
      takingsByLesson.set(row.lessonId, list);
    }

    const schedulesToInsert: Array<{
      enrollmentId: string;
      lessonId: string;
      dueDate: string | null;
      skipped: boolean;
    }> = [];
    const takingIdsToSkip: string[] = [];
    const takingIdsToUnskip: string[] = [];

    for (const update of validUpdates) {
      if (selectedEnrollment) {
        const existingSchedId = scheduleByLesson.get(update.lessonId);
        if (existingSchedId) {
          await tx
            .update(lessonSchedules)
            .set({ dueDate: update.dueDate, skipped: update.skipped })
            .where(eq(lessonSchedules.id, existingSchedId));
        } else {
          schedulesToInsert.push({
            enrollmentId: selectedEnrollment.id,
            lessonId: update.lessonId,
            dueDate: update.dueDate,
            skipped: update.skipped,
          });
        }

        if (enrollments.length <= 1) {
          await tx
            .update(lessons)
            .set({ dueDate: update.dueDate })
            .where(
              and(
                eq(lessons.id, update.lessonId),
                eq(lessons.courseId, course.id),
              ),
            );
        }
      } else {
        await tx
          .update(lessons)
          .set({ dueDate: update.dueDate })
          .where(
            and(
              eq(lessons.id, update.lessonId),
              eq(lessons.courseId, course.id),
            ),
          );
      }

      const lessonTakings = takingsByLesson.get(update.lessonId) ?? [];
      const targetIds = selectTakingIdsForSkipChange(
        lessonTakings,
        update.skipped,
      );
      if (update.skipped) {
        takingIdsToSkip.push(...targetIds);
      } else {
        takingIdsToUnskip.push(...targetIds);
      }
    }

    if (schedulesToInsert.length > 0) {
      await tx.insert(lessonSchedules).values(schedulesToInsert);
    }
    if (takingIdsToSkip.length > 0) {
      await tx
        .update(assignmentTakings)
        .set({ status: "Skipped", readyForReview: false })
        .where(inArray(assignmentTakings.id, takingIdsToSkip));
    }
    if (takingIdsToUnskip.length > 0) {
      await tx
        .update(assignmentTakings)
        .set({ status: "Incomplete", readyForReview: false })
        .where(inArray(assignmentTakings.id, takingIdsToUnskip));
    }
  });

  return { updatedCount: validUpdates.length };
}

export async function deleteLessonForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  return db.transaction(async (tx) => {
    await tx
      .update(notes)
      .set({ lessonId: null })
      .where(eq(notes.lessonId, lesson.id));

    const lessonAssignments = await tx
      .select({ id: assignments.id })
      .from(assignments)
      .where(eq(assignments.lessonId, lesson.id));

    await deleteAssignmentsCascade(
      tx,
      lessonAssignments.map((a) => a.id),
    );

    await tx
      .delete(lessons)
      .where(and(eq(lessons.id, lesson.id), eq(lessons.courseId, courseId)));

    return true;
  });
}

export async function setLessonSkippedState(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  skip: boolean,
): Promise<{ updatedCount: number }> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return { updatedCount: 0 };

  await db
    .update(lessonSchedules)
    .set({ skipped: skip })
    .where(eq(lessonSchedules.lessonId, lesson.id));

  const takings = await db
    .select({
      id: assignmentTakings.id,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  const targetIds = selectTakingIdsForSkipChange(takings, skip);
  if (targetIds.length === 0) return { updatedCount: 0 };

  await db
    .update(assignmentTakings)
    .set({
      status: skip ? "Skipped" : "Incomplete",
      readyForReview: false,
    })
    .where(inArray(assignmentTakings.id, targetIds));
  return { updatedCount: targetIds.length };
}
