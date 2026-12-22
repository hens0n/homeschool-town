import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  courseGradeSettings,
  courses,
  gradeLines,
  lessonSchedules,
  lessons,
  notes,
  questions,
  studentAnswers,
  users,
} from "@/db/schema";
import { isTakingCompleted } from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import type { PlannerLessonUpdate } from "@/domain/course-planner";
import { serializeScheduleDays } from "@/domain/course-options";
import { selectTakingIdsForSkipChange } from "@/domain/courses";
import { householdIdForParent } from "@/server/auth-context";
import { resolvePrimaryStudentForCourse } from "@/server/course-enrollments";
import {
  getCourseForParent,
  getLessonForParent,
  listEnrollmentsForCourse,
} from "@/server/courses/queries";
import type { UpdateCourseOptionsInput } from "@/server/courses/types";

export async function updateCourseStatusForParent(
  parentUserId: string,
  courseId: string,
  status: "active" | "completed" | "unassigned",
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const updated = await db
    .update(courses)
    .set({ status })
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .returning({ id: courses.id });

  return updated.length > 0;
}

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

export async function createAssignmentForLesson(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  input: {
    title: string;
    flow: "OnlineAssessment" | "EcontentTask" | "Other";
  },
): Promise<{ assignmentId: string; takingId: string | null } | null> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return null;

  const [course] = await db
    .select({ studentUserId: courses.studentUserId })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const existingOrders = await db
    .select({ sortOrder: assignments.sortOrder })
    .from(assignments)
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
      ),
    );
  const nextOrder =
    existingOrders.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;

  const [assignment] = await db
    .insert(assignments)
    .values({
      courseId,
      lessonId,
      title,
      sortOrder: nextOrder,
      flow: input.flow,
    })
    .returning({ id: assignments.id });

  const enrollments = await db
    .select({ studentUserId: courseEnrollments.studentUserId })
    .from(courseEnrollments)
    .where(eq(courseEnrollments.courseId, courseId));

  const studentIds = [
    ...new Set(
      enrollments.length > 0
        ? enrollments.map((e) => e.studentUserId)
        : course.studentUserId
          ? [course.studentUserId]
          : [],
    ),
  ];

  if (studentIds.length === 0) {
    return { assignmentId: assignment.id, takingId: null };
  }

  const insertedTakings = await db
    .insert(assignmentTakings)
    .values(
      studentIds.map((studentUserId) => ({
        assignmentId: assignment.id,
        studentUserId,
        status: "Incomplete" as const,
        graded: false,
        readyForReview: false,
      })),
    )
    .returning({ id: assignmentTakings.id });

  return {
    assignmentId: assignment.id,
    takingId: insertedTakings[0]?.id ?? null,
  };
}

export async function createCourseForParent(
  parentUserId: string,
  input: { title: string },
): Promise<{ id: string } | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const [created] = await db
    .insert(courses)
    .values({
      householdId: parent.householdId,
      studentUserId: null,
      title,
    })
    .returning({ id: courses.id });

  return { id: created.id };
}

export async function updateCourseForParent(
  parentUserId: string,
  courseId: string,
  input: UpdateCourseOptionsInput,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) return false;

  let nextStudentId: string | null = null;
  if (input.studentUserId) {
    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1);
    if (!student) return false;
    nextStudentId = student.id;
  }

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const updateSet: Partial<typeof courses.$inferInsert> = {
    title,
    studentUserId: nextStudentId,
  };
  if (input.dailyOrder !== undefined) updateSet.dailyOrder = input.dailyOrder;
  if (input.color !== undefined) updateSet.color = input.color;
  if (input.changeScheduleAfterStarting !== undefined) {
    updateSet.changeScheduleAfterStarting = input.changeScheduleAfterStarting;
  }
  if (input.startDate !== undefined) updateSet.startDate = input.startDate;
  if (input.scheduleType !== undefined) {
    updateSet.scheduleType = input.scheduleType;
  }
  if (input.scheduleDays !== undefined) {
    updateSet.scheduleDays = serializeScheduleDays(input.scheduleDays);
  }
  if (input.lessonsPerDay !== undefined) {
    updateSet.lessonsPerDay = input.lessonsPerDay;
  }
  if (input.reportPeriodType !== undefined) {
    updateSet.reportPeriodType = input.reportPeriodType;
  }
  if (input.manuallyManageDates !== undefined) {
    updateSet.manuallyManageDates = input.manuallyManageDates;
  }
  if (input.reportPeriodEndDates !== undefined) {
    updateSet.reportPeriodEndDatesJson = JSON.stringify(
      input.reportPeriodEndDates,
    );
  }
  if (input.productExpiresAt !== undefined) {
    updateSet.productExpiresAt = input.productExpiresAt;
  }

  await db
    .update(courses)
    .set(updateSet)
    .where(and(eq(courses.id, course.id), eq(courses.householdId, householdId)));

  if (input.gradeScale !== undefined) {
    await db
      .insert(courseGradeSettings)
      .values({
        courseId: course.id,
        gradeScale: input.gradeScale,
      })
      .onConflictDoUpdate({
        target: courseGradeSettings.courseId,
        set: {
          gradeScale: input.gradeScale,
          updatedAt: new Date(),
        },
      });
  }

  if (nextStudentId && nextStudentId !== course.studentUserId) {
    const courseAssignments = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(eq(assignments.courseId, course.id));
    if (courseAssignments.length > 0) {
      const assignmentIds = courseAssignments.map((a) => a.id);
      const existingTakings = await db
        .select({
          id: assignmentTakings.id,
          assignmentId: assignmentTakings.assignmentId,
        })
        .from(assignmentTakings)
        .where(inArray(assignmentTakings.assignmentId, assignmentIds));

      if (existingTakings.length > 0) {
        await db
          .update(assignmentTakings)
          .set({ studentUserId: nextStudentId })
          .where(inArray(assignmentTakings.assignmentId, assignmentIds));
      }

      const assignmentsWithTaking = new Set(
        existingTakings.map((t) => t.assignmentId),
      );
      const missingIds = assignmentIds.filter(
        (id) => !assignmentsWithTaking.has(id),
      );
      if (missingIds.length > 0) {
        await db.insert(assignmentTakings).values(
          missingIds.map((assignmentId) => ({
            assignmentId,
            studentUserId: nextStudentId,
            status: "Incomplete" as const,
            graded: false,
            readyForReview: false,
          })),
        );
      }
    }
  }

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

export async function updateAssignmentForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  input: {
    title: string;
    gradebookTitle?: string | null;
    sortOrder?: number;
    expectedDurationSeconds?: number | null;
    flow: "OnlineAssessment" | "EcontentTask" | "Other";
    targetLessonId?: string;
    completedDate?: string | null;
    updateAllCompletedInLesson?: boolean;
  },
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  const targetLessonId = input.targetLessonId ?? lessonId;
  if (targetLessonId !== lessonId) {
    const targetLesson = await getLessonForParent(
      parentUserId,
      courseId,
      targetLessonId,
    );
    if (!targetLesson) throw new Error("Target lesson not found");
  }

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const gradebookTitle =
    input.gradebookTitle === undefined
      ? undefined
      : input.gradebookTitle?.trim() || null;

  const householdId = await householdIdForParent(parentUserId);
  const primaryStudent = householdId
    ? await resolvePrimaryStudentForCourse(householdId, courseId)
    : null;

  return db.transaction(async (tx) => {
    const updateValues: Partial<typeof assignments.$inferInsert> = {
      title,
      flow: input.flow,
      lessonId: targetLessonId,
    };
    if (gradebookTitle !== undefined) {
      updateValues.gradebookTitle = gradebookTitle;
    }
    if (input.sortOrder !== undefined) {
      updateValues.sortOrder = input.sortOrder;
    }
    if (input.expectedDurationSeconds !== undefined) {
      updateValues.expectedDurationSeconds = input.expectedDurationSeconds;
    }

    const updated = await tx
      .update(assignments)
      .set(updateValues)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.courseId, courseId),
          eq(assignments.lessonId, lessonId),
        ),
      )
      .returning({ id: assignments.id });

    if (updated.length === 0) return false;

    if (input.completedDate !== undefined) {
      const takingRows = await tx
        .select({
          id: assignmentTakings.id,
          studentUserId: assignmentTakings.studentUserId,
          status: assignmentTakings.status,
          graded: assignmentTakings.graded,
        })
        .from(assignmentTakings)
        .where(
          primaryStudent
            ? and(
                eq(assignmentTakings.assignmentId, assignmentId),
                eq(
                  assignmentTakings.studentUserId,
                  primaryStudent.studentUserId,
                ),
              )
            : eq(assignmentTakings.assignmentId, assignmentId),
        );

      const primaryTaking = takingRows[0];
      if (
        primaryTaking &&
        isTakingCompleted(primaryTaking.status, primaryTaking.graded)
      ) {
        await tx
          .update(assignmentTakings)
          .set({ completedDate: input.completedDate })
          .where(eq(assignmentTakings.id, primaryTaking.id));

        if (input.updateAllCompletedInLesson && input.completedDate) {
          const siblingTakings = await tx
            .select({
              id: assignmentTakings.id,
              status: assignmentTakings.status,
              graded: assignmentTakings.graded,
            })
            .from(assignmentTakings)
            .innerJoin(
              assignments,
              eq(assignmentTakings.assignmentId, assignments.id),
            )
            .where(
              and(
                eq(assignments.courseId, courseId),
                eq(assignments.lessonId, targetLessonId),
                eq(
                  assignmentTakings.studentUserId,
                  primaryTaking.studentUserId,
                ),
              ),
            );

          const completedIds = siblingTakings
            .filter((t) => isTakingCompleted(t.status, t.graded))
            .map((t) => t.id);

          if (completedIds.length > 0) {
            await tx
              .update(assignmentTakings)
              .set({ completedDate: input.completedDate })
              .where(inArray(assignmentTakings.id, completedIds));
          }
        }
      }
    }

    return true;
  });
}

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function deleteAssignmentsCascade(
  tx: DbTransaction,
  assignmentIds: string[],
) {
  if (assignmentIds.length === 0) return;

  const takingRows = await tx
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .where(inArray(assignmentTakings.assignmentId, assignmentIds));
  const takingIds = takingRows.map((row) => row.id);

  if (takingIds.length > 0) {
    await tx
      .delete(gradeLines)
      .where(inArray(gradeLines.takingId, takingIds));
    await tx
      .delete(studentAnswers)
      .where(inArray(studentAnswers.takingId, takingIds));
    await tx
      .delete(assignmentTakings)
      .where(inArray(assignmentTakings.id, takingIds));
  }

  await tx
    .delete(questions)
    .where(inArray(questions.assignmentId, assignmentIds));
  await tx
    .delete(assignments)
    .where(inArray(assignments.id, assignmentIds));
}

export async function deleteAssignmentForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.courseId, courseId),
          eq(assignments.lessonId, lessonId),
        ),
      )
      .limit(1);
    if (!existing) return false;

    await deleteAssignmentsCascade(tx, [existing.id]);
    return true;
  });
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

export async function completeAllAssignmentsOnLesson(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<{ updatedCount: number }> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return { updatedCount: 0 };

  const takings = await db
    .select({ id: assignmentTakings.id, status: assignmentTakings.status })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  const toComplete = takings
    .filter((t) => t.status === "Incomplete")
    .map((t) => t.id);

  if (toComplete.length === 0) return { updatedCount: 0 };

  await db
    .update(assignmentTakings)
    .set({
      status: "Done",
      readyForReview: false,
      completedDate: formatISODate(new Date()),
    })
    .where(inArray(assignmentTakings.id, toComplete));

  return { updatedCount: toComplete.length };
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
