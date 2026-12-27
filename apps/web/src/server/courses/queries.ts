import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  courseGradeSettings,
  courses,
  lessonSchedules,
  lessons,
  schoolYears,
  users,
} from "@/db/schema";
import { lessonAssignmentAction } from "@/domain/assignments";
import { lessonIsSkipped } from "@/domain/calendar";
import type { PlannerLessonRow } from "@/domain/course-planner";
import { parseReportPeriodEndDates, parseScheduleDays } from "@/domain/course-options";
import { lessonProgressPercent, sortLessonsByOrder, takingCountsTowardLessonProgress } from "@/domain/courses";
import { householdIdForParent } from "@/server/auth-context";
import {
  loadScheduledDueDateMap,
  resolveLessonDueDate,
  resolvePrimaryStudentForCourse,
} from "@/server/course-enrollments";
import type {
  CourseEnrollmentItem,
  CourseResourceItem,
  ParentCourseDetail,
  ParentCourseListItem,
  ParentLessonAssignmentItem,
  ParentLessonDetail,
  ParentLessonListItem,
} from "@/server/courses/types";

export async function listCoursesForParent(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<ParentCourseListItem[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      dailyOrder: courses.dailyOrder,
      color: courses.color,
      legacyStudentUserId: courses.studentUserId,
      legacyStudentName: users.name,
    })
    .from(courses)
    .leftJoin(users, eq(courses.studentUserId, users.id))
    .where(eq(courses.householdId, householdId))
    .orderBy(asc(courses.dailyOrder), asc(courses.title));

  if (courseRows.length === 0) return [];

  const enrollmentRows = await db
    .select({
      courseId: courseEnrollments.courseId,
      studentUserId: courseEnrollments.studentUserId,
      studentName: users.name,
      schoolYearName: schoolYears.name,
      status: courseEnrollments.status,
    })
    .from(courseEnrollments)
    .innerJoin(users, eq(courseEnrollments.studentUserId, users.id))
    .innerJoin(schoolYears, eq(courseEnrollments.schoolYearId, schoolYears.id))
    .where(
      inArray(
        courseEnrollments.courseId,
        courseRows.map((c) => c.id),
      ),
    );

  const enrollmentsByCourse = new Map<string, typeof enrollmentRows>();
  for (const row of enrollmentRows) {
    const list = enrollmentsByCourse.get(row.courseId) ?? [];
    list.push(row);
    enrollmentsByCourse.set(row.courseId, list);
  }

  const filtered = studentUserId
    ? courseRows.filter((course) => {
        const list = enrollmentsByCourse.get(course.id) ?? [];
        if (list.length > 0) {
          return list.some((e) => e.studentUserId === studentUserId);
        }
        return course.legacyStudentUserId === studentUserId;
      })
    : courseRows;

  return filtered.map((course) => {
    const list = enrollmentsByCourse.get(course.id) ?? [];
    const visibleEnrollments = studentUserId
      ? list.filter((e) => e.studentUserId === studentUserId)
      : list;
    const summary =
      visibleEnrollments.length > 0
        ? visibleEnrollments
            .map((e) => `${e.studentName} (${e.schoolYearName})`)
            .join(", ")
        : course.legacyStudentName ?? null;
    return {
      id: course.id,
      title: course.title,
      dailyOrder: course.dailyOrder,
      color: course.color,
      studentName:
        visibleEnrollments[0]?.studentName ?? course.legacyStudentName ?? null,
      enrollmentsSummary: summary,
    };
  });
}

export async function listEnrollmentsForCourse(
  parentUserId: string,
  courseId: string,
): Promise<CourseEnrollmentItem[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .limit(1);
  if (!course) return [];

  return db
    .select({
      id: courseEnrollments.id,
      courseId: courseEnrollments.courseId,
      studentUserId: courseEnrollments.studentUserId,
      studentName: users.name,
      schoolYearId: courseEnrollments.schoolYearId,
      schoolYearName: schoolYears.name,
      schoolYearStartDate: schoolYears.startDate,
      status: courseEnrollments.status,
    })
    .from(courseEnrollments)
    .innerJoin(users, eq(courseEnrollments.studentUserId, users.id))
    .innerJoin(schoolYears, eq(courseEnrollments.schoolYearId, schoolYears.id))
    .where(eq(courseEnrollments.courseId, course.id))
    .orderBy(asc(schoolYears.startDate), asc(users.name));
}

export async function getCourseForParent(
  parentUserId: string,
  courseId: string,
): Promise<ParentCourseDetail | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const [row] = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentName: users.name,
      studentUserId: courses.studentUserId,
      status: courses.status,
      gradeScale: courseGradeSettings.gradeScale,
      dailyOrder: courses.dailyOrder,
      color: courses.color,
      changeScheduleAfterStarting: courses.changeScheduleAfterStarting,
      startDate: courses.startDate,
      scheduleType: courses.scheduleType,
      scheduleDays: courses.scheduleDays,
      lessonsPerDay: courses.lessonsPerDay,
      reportPeriodType: courses.reportPeriodType,
      manuallyManageDates: courses.manuallyManageDates,
      reportPeriodEndDatesJson: courses.reportPeriodEndDatesJson,
      productExpiresAt: courses.productExpiresAt,
      teacherName: courses.teacherName,
      teacherBio: courses.teacherBio,
      courseInfo: courses.courseInfo,
      resourcesJson: courses.resourcesJson,
    })
    .from(courses)
    .leftJoin(users, eq(courses.studentUserId, users.id))
    .leftJoin(
      courseGradeSettings,
      eq(courseGradeSettings.courseId, courses.id),
    )
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .limit(1);

  if (!row) return null;

  let resources: CourseResourceItem[] = [];
  if (row.resourcesJson) {
    try {
      const parsed = JSON.parse(row.resourcesJson);
      if (Array.isArray(parsed)) {
        resources = parsed;
      }
    } catch {
      resources = [];
    }
  }

  return {
    id: row.id,
    title: row.title,
    studentName: row.studentName ?? null,
    studentUserId: row.studentUserId,
    status: row.status,
    gradeScale: row.gradeScale ?? "10-point",
    dailyOrder: row.dailyOrder,
    color: row.color,
    changeScheduleAfterStarting: row.changeScheduleAfterStarting,
    startDate: row.startDate,
    scheduleType: row.scheduleType,
    scheduleDays: parseScheduleDays(row.scheduleDays),
    lessonsPerDay: row.lessonsPerDay,
    reportPeriodType: row.reportPeriodType,
    manuallyManageDates: row.manuallyManageDates,
    reportPeriodEndDates: parseReportPeriodEndDates(
      row.reportPeriodEndDatesJson,
    ),
    productExpiresAt: row.productExpiresAt,
    teacherName: row.teacherName,
    teacherBio: row.teacherBio,
    courseInfo: row.courseInfo,
    resources,
  };
}

async function studentUserIdForCourse(
  courseId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ studentUserId: courses.studentUserId })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  return row?.studentUserId ?? null;
}

export async function withLessonProgress(
  courseId: string,
  studentUserId: string,
  rows: Array<{
    id: string;
    title: string;
    dueLabel: string | null;
    dueDate: string | null;
    sortOrder: number;
  }>,
): Promise<ParentLessonListItem[]> {
  const sorted = sortLessonsByOrder(rows);
  if (sorted.length === 0) return [];

  const lessonIds = sorted.map((r) => r.id);
  const assignmentRows = await db
    .select({
      lessonId: assignments.lessonId,
      assignmentId: assignments.id,
      takingStatus: assignmentTakings.status,
      graded: assignmentTakings.graded,
      takingId: assignmentTakings.id,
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
        inArray(assignments.lessonId, lessonIds),
      ),
    );

  const totals = new Map<string, number>();
  const dones = new Map<string, number>();
  for (const row of assignmentRows) {
    if (!row.lessonId) continue;
    totals.set(row.lessonId, (totals.get(row.lessonId) ?? 0) + 1);
    if (
      row.takingId &&
      takingCountsTowardLessonProgress({
        status: row.takingStatus!,
        graded: row.graded ?? false,
      })
    ) {
      dones.set(row.lessonId, (dones.get(row.lessonId) ?? 0) + 1);
    }
  }

  return sorted.map((row) => ({
    ...row,
    progressPercent: lessonProgressPercent(
      dones.get(row.id) ?? 0,
      totals.get(row.id) ?? 0,
    ),
  }));
}

export async function listLessonsForCourse(
  parentUserId: string,
  courseId: string,
): Promise<ParentLessonListItem[]> {
  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) return [];

  const studentUserId = await studentUserIdForCourse(courseId);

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

  if (!studentUserId) {
    return sortLessonsByOrder(rows).map((row) => ({
      ...row,
      progressPercent: null,
    }));
  }

  const scheduledMap = await loadScheduledDueDateMap(
    rows.map((row) => row.id),
    [studentUserId],
  );
  const effectiveRows = rows.map((row) => ({
    ...row,
    dueDate: resolveLessonDueDate(
      row.id,
      studentUserId,
      row.dueDate,
      scheduledMap,
    ),
  }));

  return withLessonProgress(courseId, studentUserId, effectiveRows);
}

export async function getLessonForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<ParentLessonDetail | null> {
  const course = await getCourseForParent(parentUserId, courseId);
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

export async function listAssignmentsForLesson(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<ParentLessonAssignmentItem[]> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return [];

  const householdId = await householdIdForParent(parentUserId);
  const primary = householdId
    ? await resolvePrimaryStudentForCourse(householdId, courseId)
    : null;

  const baseRows = await db
    .select({
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
      title: assignments.title,
      gradebookTitle: assignments.gradebookTitle,
      sortOrder: assignments.sortOrder,
      expectedDurationSeconds: assignments.expectedDurationSeconds,
      flow: assignments.flow,
      weightCategory: assignments.weightCategory,
    })
    .from(assignments)
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
      ),
    )
    .orderBy(asc(assignments.sortOrder), asc(assignments.id));

  const takingRows =
    primary && baseRows.length > 0
      ? await db
          .select({
            id: assignmentTakings.id,
            assignmentId: assignmentTakings.assignmentId,
            status: assignmentTakings.status,
            graded: assignmentTakings.graded,
            completedDate: assignmentTakings.completedDate,
          })
          .from(assignmentTakings)
          .where(
            and(
              inArray(
                assignmentTakings.assignmentId,
                baseRows.map((a) => a.assignmentId),
              ),
              eq(assignmentTakings.studentUserId, primary.studentUserId),
            ),
          )
      : [];

  const takingByAssignment = new Map(
    takingRows.map((t) => [t.assignmentId, t]),
  );

  const rows = baseRows.map((a) => {
    const taking = takingByAssignment.get(a.assignmentId);
    return {
      ...a,
      takingId: taking?.id ?? null,
      status: taking?.status ?? null,
      graded: taking?.graded ?? null,
      completedDate: taking?.completedDate ?? null,
    };
  });

  return rows.map((row) => {
    const item: ParentLessonAssignmentItem = {
      id: row.assignmentId,
      lessonId: row.lessonId ?? lessonId,
      title: row.title,
      gradebookTitle: row.gradebookTitle,
      sortOrder: row.sortOrder,
      expectedDurationSeconds: row.expectedDurationSeconds,
      flow: row.flow,
      weightCategory: row.weightCategory,
      takingId: row.takingId,
      status: row.status,
      graded: Boolean(row.graded),
      completedDate: row.completedDate,
    };
    const action = lessonAssignmentAction({
      flow: row.flow,
      takingId: row.takingId,
      status: row.status,
      graded: row.graded,
    });
    if (action) item.action = action;
    return item;
  });
}

export async function listPlannerLessonsForCourse(
  parentUserId: string,
  courseId: string,
  enrollmentId?: string | null,
): Promise<PlannerLessonRow[]> {
  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) return [];

  const enrollments = await listEnrollmentsForCourse(parentUserId, courseId);
  const selectedEnrollment = enrollmentId
    ? enrollments.find((e) => e.id === enrollmentId) ?? null
    : enrollments[0] ?? null;

  const rawLessons = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueLabel: lessons.dueLabel,
      dueDate: lessons.dueDate,
      sortOrder: lessons.sortOrder,
    })
    .from(lessons)
    .where(eq(lessons.courseId, courseId));

  if (rawLessons.length === 0) return [];

  if (selectedEnrollment) {
    const schedules = await db
      .select({
        lessonId: lessonSchedules.lessonId,
        dueDate: lessonSchedules.dueDate,
        skipped: lessonSchedules.skipped,
      })
      .from(lessonSchedules)
      .where(eq(lessonSchedules.enrollmentId, selectedEnrollment.id));
    const scheduleByLesson = new Map(schedules.map((s) => [s.lessonId, s]));

    const lessonsWithDates = rawLessons.map((lesson) => ({
      ...lesson,
      dueDate: scheduleByLesson.has(lesson.id)
        ? (scheduleByLesson.get(lesson.id)?.dueDate ?? null)
        : lesson.dueDate,
    }));

    const withProgress = await withLessonProgress(
      courseId,
      selectedEnrollment.studentUserId,
      lessonsWithDates,
    );

    const lessonIds = withProgress.map((lesson) => lesson.id);
    const takingRows = await db
      .select({
        lessonId: assignments.lessonId,
        status: assignmentTakings.status,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .where(
        and(
          inArray(assignments.lessonId, lessonIds),
          eq(assignmentTakings.studentUserId, selectedEnrollment.studentUserId),
        ),
      );

    const statusesByLesson = new Map<string, Array<{ status: string }>>();
    for (const row of takingRows) {
      if (!row.lessonId) continue;
      const list = statusesByLesson.get(row.lessonId) ?? [];
      list.push({ status: row.status });
      statusesByLesson.set(row.lessonId, list);
    }

    return withProgress.map((lesson) => {
      const sched = scheduleByLesson.get(lesson.id);
      const takingsSkipped = lessonIsSkipped(
        statusesByLesson.get(lesson.id) ?? [],
      );
      return {
        ...lesson,
        skipped: sched ? sched.skipped || takingsSkipped : takingsSkipped,
      };
    });
  }

  const baseLessons = await listLessonsForCourse(parentUserId, courseId);
  return baseLessons.map((lesson) => ({
    ...lesson,
    skipped: false,
  }));
}
