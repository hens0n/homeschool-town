import { cache } from "react";
import { and, eq, gt, inArray, isNotNull, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  dismissedAlerts,
  gradeLines,
  lessons,
  questions,
} from "@/db/schema";
import { buildStudentAlerts, type StudentAlert } from "@/domain/alerts";
import { addDays, formatISODate, parseISODate } from "@/domain/calendar";
import {
  lessonProgressPercent,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";
import { isLessonLockedByWorkAhead } from "@/domain/settings";
import {
  loadScheduledDueDateMap,
  resolveLessonDueDate,
  resolveStudentEffectiveCourses,
} from "@/server/course-enrollments";
import { getUserSettings } from "@/server/settings";

async function loadAlertsForStudent(
  studentUserId: string,
  todayISO: string,
): Promise<StudentAlert[]> {
  const [settings, dismissedRows, effectiveCourses] = await Promise.all([
    getUserSettings(studentUserId),
    db
      .select({ alertKey: dismissedAlerts.alertKey })
      .from(dismissedAlerts)
      .where(eq(dismissedAlerts.userId, studentUserId)),
    resolveStudentEffectiveCourses(studentUserId),
  ]);

  const dismissedKeys = new Set(dismissedRows.map((r) => r.alertKey));
  const courseIds = effectiveCourses.map((c) => c.courseId);
  const courseTitleById = new Map(
    effectiveCourses.map((c) => [c.courseId, c.courseTitle]),
  );

  const [takingRows, retakeRows, commentRows, lessonRows] = await Promise.all([
    db
      .select({
        takingId: assignmentTakings.id,
        assignmentId: assignments.id,
        lessonId: assignments.lessonId,
        courseId: assignments.courseId,
        courseTitle: courses.title,
        title: assignments.title,
        status: assignmentTakings.status,
        graded: assignmentTakings.graded,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .where(eq(assignmentTakings.studentUserId, studentUserId)),
    db
      .select({
        takingId: assignmentTakings.id,
        title: assignments.title,
        courseTitle: courses.title,
        attemptNumber: assignmentTakings.attemptNumber,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .where(
        and(
          eq(assignmentTakings.studentUserId, studentUserId),
          eq(assignmentTakings.status, "Incomplete"),
          eq(assignments.flow, "OnlineAssessment"),
          gt(assignmentTakings.attemptNumber, 1),
        ),
      ),
    db
      .select({
        takingId: gradeLines.takingId,
        comment: gradeLines.comment,
      })
      .from(gradeLines)
      .innerJoin(
        assignmentTakings,
        eq(gradeLines.takingId, assignmentTakings.id),
      )
      .where(
        and(
          eq(assignmentTakings.studentUserId, studentUserId),
          isNotNull(gradeLines.comment),
          ne(gradeLines.comment, ""),
        ),
      ),
    settings.upcomingAssessmentsAlert && courseIds.length > 0
      ? db
          .select({
            id: lessons.id,
            courseId: lessons.courseId,
            title: lessons.title,
            dueDate: lessons.dueDate,
          })
          .from(lessons)
          .where(inArray(lessons.courseId, courseIds))
      : Promise.resolve([]),
  ]);

  const gradedTakings = takingRows.filter(
    (r) => r.graded && !dismissedKeys.has(`graded-${r.takingId}`),
  );
  const possibleByAssignment = new Map<string, number>();
  const earnedByTaking = new Map<string, number>();

  if (settings.allowSeeGrades && gradedTakings.length > 0) {
    const assignmentIds = [
      ...new Set(gradedTakings.map((r) => r.assignmentId)),
    ];
    const takingIds = gradedTakings.map((r) => r.takingId);
    const [qRows, gRows] = await Promise.all([
      db
        .select({
          assignmentId: questions.assignmentId,
          pointsPossible: questions.pointsPossible,
        })
        .from(questions)
        .where(inArray(questions.assignmentId, assignmentIds)),
      db
        .select({
          takingId: gradeLines.takingId,
          pointsEarned: gradeLines.pointsEarned,
        })
        .from(gradeLines)
        .where(inArray(gradeLines.takingId, takingIds)),
    ]);
    for (const q of qRows) {
      possibleByAssignment.set(
        q.assignmentId,
        (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
      );
    }
    for (const g of gRows) {
      earnedByTaking.set(
        g.takingId,
        (earnedByTaking.get(g.takingId) ?? 0) + g.pointsEarned,
      );
    }
  }

  const takingById = new Map(takingRows.map((t) => [t.takingId, t]));
  const commentCountByTaking = new Map<string, number>();
  for (const row of commentRows) {
    if (!row.comment?.trim()) continue;
    commentCountByTaking.set(
      row.takingId,
      (commentCountByTaking.get(row.takingId) ?? 0) + 1,
    );
  }

  const comments: Array<{
    takingId: string;
    title: string;
    courseTitle: string;
    commentCount: number;
  }> = [];
  for (const [takingId, count] of commentCountByTaking.entries()) {
    const meta = takingById.get(takingId);
    if (!meta) continue;
    comments.push({
      takingId,
      title: meta.title,
      courseTitle: meta.courseTitle,
      commentCount: count,
    });
  }

  const upcoming: Array<{
    lessonId: string;
    courseId: string;
    title: string;
    courseTitle: string;
    dueDate: string;
  }> = [];
  if (settings.upcomingAssessmentsAlert && lessonRows.length > 0) {
    const scheduledMap = await loadScheduledDueDateMap(
      lessonRows.map((l) => l.id),
      [studentUserId],
    );
    const takingsByLesson = new Map<
      string,
      Array<{ status: string; graded: boolean }>
    >();
    for (const t of takingRows) {
      if (!t.lessonId) continue;
      const list = takingsByLesson.get(t.lessonId) ?? [];
      list.push({ status: t.status, graded: t.graded });
      takingsByLesson.set(t.lessonId, list);
    }

    const windowEnd = formatISODate(addDays(parseISODate(todayISO), 7));
    for (const lesson of lessonRows) {
      const dueDate = resolveLessonDueDate(
        lesson.id,
        studentUserId,
        lesson.dueDate,
        scheduledMap,
      );
      if (!dueDate || dueDate < todayISO || dueDate > windowEnd) continue;
      if (isLessonLockedByWorkAhead(dueDate, todayISO, settings.workAhead)) {
        continue;
      }
      const lt = takingsByLesson.get(lesson.id) ?? [];
      const doneCount = lt.filter(takingCountsTowardLessonProgress).length;
      if (lessonProgressPercent(doneCount, lt.length) === 100) continue;

      upcoming.push({
        lessonId: lesson.id,
        courseId: lesson.courseId,
        title: lesson.title,
        courseTitle: courseTitleById.get(lesson.courseId) ?? "Course",
        dueDate,
      });
    }
    upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  return buildStudentAlerts({
    graded: gradedTakings.slice(0, 10).map((r) => ({
      takingId: r.takingId,
      title: r.title,
      courseTitle: r.courseTitle,
      courseId: r.courseId,
      pointsEarned: settings.allowSeeGrades
        ? (earnedByTaking.get(r.takingId) ?? 0)
        : null,
      pointsPossible: settings.allowSeeGrades
        ? (possibleByAssignment.get(r.assignmentId) ?? 0)
        : null,
      allowSeeGrades: settings.allowSeeGrades,
    })),
    comments,
    retakes: retakeRows,
    upcoming: upcoming.slice(0, 10),
  }).filter((a) => !dismissedKeys.has(a.id));
}

const cachedAlertsForStudent = cache(loadAlertsForStudent);

export async function listAlertsForStudent(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<StudentAlert[]> {
  return cachedAlertsForStudent(studentUserId, todayISO);
}
