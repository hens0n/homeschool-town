import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  lessonSchedules,
  lessons,
} from "@/db/schema";
import { studentLessonAssignmentAction } from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import { resolveStudentEffectiveCourses } from "@/server/course-enrollments";
import { withLessonProgress } from "@/server/courses/queries";
import type {
  LessonDetail,
  ParentLessonAssignmentItem,
  ParentLessonListItem,
  StudentCourseListItem,
} from "@/server/courses/types";

export async function listCoursesForStudent(
  studentUserId: string,
): Promise<StudentCourseListItem[]> {
  const effective = await resolveStudentEffectiveCourses(studentUserId);
  return effective.map((entry) => ({
    id: entry.courseId,
    title: entry.courseTitle,
  }));
}

export async function getCourseForStudent(
  studentUserId: string,
  courseId: string,
): Promise<StudentCourseListItem | null> {
  const [entry] = await resolveStudentEffectiveCourses(studentUserId, [
    courseId,
  ]);
  if (!entry) return null;
  return {
    id: entry.courseId,
    title: entry.courseTitle,
  };
}

export async function listLessonsForStudentCourse(
  studentUserId: string,
  courseId: string,
): Promise<ParentLessonListItem[]> {
  const course = await getCourseForStudent(studentUserId, courseId);
  if (!course) return [];

  const [enrollment] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .where(
      and(
        eq(courseEnrollments.courseId, courseId),
        eq(courseEnrollments.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueLabel: lessons.dueLabel,
      dueDate: lessons.dueDate,
      sortOrder: lessons.sortOrder,
    })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));

  if (enrollment) {
    const schedules = await db
      .select({
        lessonId: lessonSchedules.lessonId,
        dueDate: lessonSchedules.dueDate,
      })
      .from(lessonSchedules)
      .where(eq(lessonSchedules.enrollmentId, enrollment.id));
    const dateByLesson = new Map(schedules.map((s) => [s.lessonId, s.dueDate]));
    const withEnrollmentDates = rows.map((row) => ({
      ...row,
      dueDate: dateByLesson.has(row.id)
        ? (dateByLesson.get(row.id) ?? null)
        : row.dueDate,
    }));
    return withLessonProgress(courseId, studentUserId, withEnrollmentDates);
  }

  return withLessonProgress(courseId, studentUserId, rows);
}

export async function getLessonForStudent(
  studentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<LessonDetail | null> {
  const course = await getCourseForStudent(studentUserId, courseId);
  if (!course) return null;

  const [row] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      courseId: lessons.courseId,
      overview: lessons.overview,
    })
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.courseId, courseId)))
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    title: row.title,
    courseId: row.courseId,
    courseTitle: course.title,
    overview: row.overview,
  };
}

export async function listAssignmentsForLessonAsStudent(
  studentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<ParentLessonAssignmentItem[]> {
  const lesson = await getLessonForStudent(studentUserId, courseId, lessonId);
  if (!lesson) return [];

  const rows = await db
    .select({
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
      title: assignments.title,
      gradebookTitle: assignments.gradebookTitle,
      sortOrder: assignments.sortOrder,
      expectedDurationSeconds: assignments.expectedDurationSeconds,
      flow: assignments.flow,
      takingId: assignmentTakings.id,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
      completedDate: assignmentTakings.completedDate,
    })
    .from(assignments)
    .leftJoin(
      assignmentTakings,
      and(
        eq(assignmentTakings.assignmentId, assignments.id),
        eq(assignmentTakings.studentUserId, studentUserId),
      ),
    )
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
      ),
    )
    .orderBy(asc(assignments.sortOrder), asc(assignments.id));

  return rows.map((row) => {
    const item: ParentLessonAssignmentItem = {
      id: row.assignmentId,
      lessonId: row.lessonId ?? lessonId,
      title: row.title,
      gradebookTitle: row.gradebookTitle,
      sortOrder: row.sortOrder,
      expectedDurationSeconds: row.expectedDurationSeconds,
      flow: row.flow,
      takingId: row.takingId,
      status: row.status,
      graded: Boolean(row.graded),
      completedDate: row.completedDate,
    };
    const action = studentLessonAssignmentAction({
      flow: row.flow,
      takingId: row.takingId,
      status: row.status,
    });
    if (action) item.action = action;
    return item;
  });
}

export async function toggleStudentTaskCompletion(
  studentUserId: string,
  takingId: string,
  completed: boolean,
): Promise<boolean> {
  const [row] = await db
    .select({
      id: assignmentTakings.id,
      flow: assignments.flow,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(
      and(
        eq(assignmentTakings.id, takingId),
        eq(assignmentTakings.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  if (!row || row.flow === "OnlineAssessment") return false;

  await db
    .update(assignmentTakings)
    .set({
      status: completed ? "Done" : "Incomplete",
      readyForReview: false,
      completedDate: completed ? formatISODate(new Date()) : null,
    })
    .where(eq(assignmentTakings.id, row.id));

  return true;
}
