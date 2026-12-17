import { and, asc, eq, inArray } from "drizzle-orm";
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
  schoolYears,
  studentAnswers,
  users,
} from "@/db/schema";
import {
  isTakingCompleted,
  lessonAssignmentAction,
  studentLessonAssignmentAction,
} from "@/domain/assignments";
import { formatISODate, lessonIsSkipped } from "@/domain/calendar";
import type {
  PlannerLessonRow,
  PlannerLessonUpdate,
} from "@/domain/course-planner";
import {
  parseReportPeriodEndDates,
  parseScheduleDays,
  serializeScheduleDays,
  type Weekday,
} from "@/domain/course-options";
import {
  lessonProgressPercent,
  sortLessonsByOrder,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";

export type CourseEnrollmentItem = {
  id: string;
  courseId: string;
  studentUserId: string;
  studentName: string;
  schoolYearId: string;
  schoolYearName: string;
  schoolYearStartDate: string;
  status: string;
};

export type ParentCourseListItem = {
  id: string;
  title: string;
  dailyOrder: number;
  color: string;
  studentName: string | null;
  enrollmentsSummary: string | null;
};

export type CourseResourceItem = {
  title: string;
  type: string;
  relatesTo: string;
  url: string;
};

export type ParentCourseDetail = {
  id: string;
  title: string;
  studentName: string | null;
  studentUserId: string | null;
  status: string;
  gradeScale: string;
  dailyOrder: number;
  color: string;
  changeScheduleAfterStarting: boolean;
  startDate: string | null;
  scheduleType: string;
  scheduleDays: Weekday[];
  lessonsPerDay: number;
  reportPeriodType: string;
  manuallyManageDates: boolean;
  reportPeriodEndDates: string[];
  productExpiresAt: string | null;
  teacherName: string | null;
  teacherBio: string | null;
  courseInfo: string | null;
  resources: CourseResourceItem[];
};

export type ParentLessonListItem = {
  id: string;
  title: string;
  dueLabel: string | null;
  dueDate: string | null;
  sortOrder: number;
  progressPercent: number | null;
};

export type ParentLessonDetail = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  overview: string | null;
};

export type ParentLessonAssignmentItem = {
  id: string;
  lessonId: string;
  title: string;
  gradebookTitle: string | null;
  sortOrder: number;
  expectedDurationSeconds: number | null;
  flow: "OnlineAssessment" | "EcontentTask" | "Other";
  takingId: string | null;
  status: string | null;
  graded: boolean;
  completedDate: string | null;
  action?: { href: string; label: string };
};

export type LessonDetail = ParentLessonDetail;

async function householdIdForParent(
  parentUserId: string,
): Promise<string | null> {
  const [parent] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  return parent?.householdId ?? null;
}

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

export async function enrollStudentInCourseForParent(
  parentUserId: string,
  input: {
    courseId: string;
    studentUserId: string;
    schoolYearId: string;
  },
): Promise<{ id: string } | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const [[course], [student], [schoolYear]] = await Promise.all([
    db
      .select({ id: courses.id, studentUserId: courses.studentUserId })
      .from(courses)
      .where(
        and(
          eq(courses.id, input.courseId),
          eq(courses.householdId, householdId),
        ),
      )
      .limit(1),
    db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1),
    db
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(
        and(
          eq(schoolYears.id, input.schoolYearId),
          eq(schoolYears.householdId, householdId),
        ),
      )
      .limit(1),
  ]);

  if (!course || !student || !schoolYear) return null;

  const [existing] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .where(
      and(
        eq(courseEnrollments.courseId, course.id),
        eq(courseEnrollments.studentUserId, student.id),
        eq(courseEnrollments.schoolYearId, schoolYear.id),
      ),
    )
    .limit(1);

  if (existing) {
    throw new Error(
      "This student is already assigned to this course for that school year",
    );
  }

  const [created] = await db
    .insert(courseEnrollments)
    .values({
      courseId: course.id,
      studentUserId: student.id,
      schoolYearId: schoolYear.id,
      status: "active",
    })
    .returning({ id: courseEnrollments.id });

  const enrollmentId = created.id;

  if (!course.studentUserId) {
    await db
      .update(courses)
      .set({ studentUserId: student.id })
      .where(eq(courses.id, course.id));
  }

  const courseLessons = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(eq(lessons.courseId, course.id));

  if (courseLessons.length > 0) {
    await db.insert(lessonSchedules).values(
      courseLessons.map((lesson) => ({
        enrollmentId,
        lessonId: lesson.id,
        dueDate: null,
        skipped: false,
      })),
    );
  }

  const courseAssignments = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(eq(assignments.courseId, course.id));

  if (courseAssignments.length > 0) {
    const assignmentIds = courseAssignments.map((a) => a.id);
    const existingTakings = await db
      .select({ assignmentId: assignmentTakings.assignmentId })
      .from(assignmentTakings)
      .where(
        and(
          inArray(assignmentTakings.assignmentId, assignmentIds),
          eq(assignmentTakings.studentUserId, student.id),
        ),
      );
    const existingSet = new Set(existingTakings.map((t) => t.assignmentId));
    const missing = assignmentIds.filter((id) => !existingSet.has(id));
    if (missing.length > 0) {
      await db.insert(assignmentTakings).values(
        missing.map((assignmentId) => ({
          assignmentId,
          studentUserId: student.id,
          status: "Incomplete" as const,
          graded: false,
          readyForReview: false,
        })),
      );
    }
  }

  return { id: enrollmentId };
}

export async function updateEnrollmentStatusForParent(
  parentUserId: string,
  enrollmentId: string,
  status: "active" | "completed" | "unassigned",
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const [row] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.id, enrollmentId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);
  if (!row) return false;

  await db
    .update(courseEnrollments)
    .set({ status })
    .where(eq(courseEnrollments.id, row.id));
  return true;
}

export async function removeEnrollmentForParent(
  parentUserId: string,
  enrollmentId: string,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const [row] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.id, enrollmentId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);
  if (!row) return false;

  await db.delete(courseEnrollments).where(eq(courseEnrollments.id, row.id));
  return true;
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

async function withLessonProgress(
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

  return withLessonProgress(courseId, studentUserId, rows);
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
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .leftJoin(
      assignmentTakings,
      and(
        eq(assignmentTakings.assignmentId, assignments.id),
        eq(assignmentTakings.studentUserId, courses.studentUserId),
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

export type StudentCourseListItem = {
  id: string;
  title: string;
};

export async function listCoursesForStudent(
  studentUserId: string,
): Promise<StudentCourseListItem[]> {
  const [student] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);

  if (!student || student.role !== "student") return [];

  const enrolled = await db
    .select({
      id: courses.id,
      title: courses.title,
    })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(eq(courseEnrollments.studentUserId, studentUserId));

  const legacy = await db
    .select({
      id: courses.id,
      title: courses.title,
    })
    .from(courses)
    .where(eq(courses.studentUserId, studentUserId));

  const seen = new Set<string>();
  const combined: StudentCourseListItem[] = [];
  for (const row of [...enrolled, ...legacy]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    combined.push(row);
  }
  return combined;
}

export async function getCourseForStudent(
  studentUserId: string,
  courseId: string,
): Promise<StudentCourseListItem | null> {
  const [enrolled] = await db
    .select({ id: courses.id, title: courses.title })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.courseId, courseId),
        eq(courseEnrollments.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  if (enrolled) return enrolled;

  const [row] = await db
    .select({ id: courses.id, title: courses.title })
    .from(courses)
    .where(
      and(
        eq(courses.id, courseId),
        eq(courses.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  return row ?? null;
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

  await db
    .update(lessons)
    .set({
      title,
      dueDate: input.dueDate,
      overview: input.overview,
    })
    .where(and(eq(lessons.id, lessonId), eq(lessons.courseId, courseId)));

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

export type UpdateCourseOptionsInput = {
  title: string;
  studentUserId: string | null;
  gradeScale?: "10-point" | "7-point";
  dailyOrder?: number;
  color?: string;
  changeScheduleAfterStarting?: boolean;
  startDate?: string | null;
  scheduleType?: string;
  scheduleDays?: Weekday[];
  lessonsPerDay?: number;
  reportPeriodType?: string;
  manuallyManageDates?: boolean;
  reportPeriodEndDates?: string[];
  productExpiresAt?: string | null;
};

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

  let updatedCount = 0;
  for (const update of updates) {
    if (!validIds.has(update.lessonId)) continue;

    if (selectedEnrollment) {
      const [existingSched] = await db
        .select({ id: lessonSchedules.id })
        .from(lessonSchedules)
        .where(
          and(
            eq(lessonSchedules.enrollmentId, selectedEnrollment.id),
            eq(lessonSchedules.lessonId, update.lessonId),
          ),
        )
        .limit(1);

      if (existingSched) {
        await db
          .update(lessonSchedules)
          .set({ dueDate: update.dueDate, skipped: update.skipped })
          .where(eq(lessonSchedules.id, existingSched.id));
      } else {
        await db.insert(lessonSchedules).values({
          enrollmentId: selectedEnrollment.id,
          lessonId: update.lessonId,
          dueDate: update.dueDate,
          skipped: update.skipped,
        });
      }

      if (enrollments.length <= 1) {
        await db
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
      await db
        .update(lessons)
        .set({ dueDate: update.dueDate })
        .where(
          and(eq(lessons.id, update.lessonId), eq(lessons.courseId, course.id)),
        );
    }

    const takingRows = await db
      .select({
        id: assignmentTakings.id,
        status: assignmentTakings.status,
      })
      .from(assignmentTakings)
      .innerJoin(
        assignments,
        eq(assignmentTakings.assignmentId, assignments.id),
      )
      .where(
        selectedEnrollment
          ? and(
              eq(assignments.lessonId, update.lessonId),
              eq(
                assignmentTakings.studentUserId,
                selectedEnrollment.studentUserId,
              ),
            )
          : eq(assignments.lessonId, update.lessonId),
      );

    if (takingRows.length > 0) {
      if (update.skipped) {
        await db
          .update(assignmentTakings)
          .set({ status: "Skipped", readyForReview: false })
          .where(
            inArray(
              assignmentTakings.id,
              takingRows.map((row) => row.id),
            ),
          );
      } else {
        const skippedIds = takingRows
          .filter((row) => row.status === "Skipped")
          .map((row) => row.id);
        if (skippedIds.length > 0) {
          await db
            .update(assignmentTakings)
            .set({ status: "Incomplete", readyForReview: false })
            .where(inArray(assignmentTakings.id, skippedIds));
        }
      }
    }

    updatedCount += 1;
  }

  return { updatedCount };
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

  const [course] = await db
    .select({ studentUserId: courses.studentUserId })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);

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
          course?.studentUserId
            ? and(
                eq(assignmentTakings.assignmentId, assignmentId),
                eq(assignmentTakings.studentUserId, course.studentUserId),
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

async function deleteAssignmentsCascade(assignmentIds: string[]) {
  if (assignmentIds.length === 0) return;

  const takingRows = await db
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .where(inArray(assignmentTakings.assignmentId, assignmentIds));
  const takingIds = takingRows.map((row) => row.id);

  if (takingIds.length > 0) {
    await db
      .delete(gradeLines)
      .where(inArray(gradeLines.takingId, takingIds));
    await db
      .delete(studentAnswers)
      .where(inArray(studentAnswers.takingId, takingIds));
    await db
      .delete(assignmentTakings)
      .where(inArray(assignmentTakings.id, takingIds));
  }

  await db
    .delete(questions)
    .where(inArray(questions.assignmentId, assignmentIds));
  await db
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

  const [existing] = await db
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

  await deleteAssignmentsCascade([existing.id]);
  return true;
}

export async function deleteLessonForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  await db
    .update(notes)
    .set({ lessonId: null })
    .where(eq(notes.lessonId, lesson.id));

  const lessonAssignments = await db
    .select({ id: assignments.id })
    .from(assignments)
    .where(eq(assignments.lessonId, lesson.id));

  await deleteAssignmentsCascade(lessonAssignments.map((a) => a.id));

  await db
    .delete(lessons)
    .where(and(eq(lessons.id, lesson.id), eq(lessons.courseId, courseId)));

  return true;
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

  const takings = await db
    .select({ id: assignmentTakings.id, status: assignmentTakings.status })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  if (takings.length === 0) return { updatedCount: 0 };

  if (skip) {
    const ids = takings.map((t) => t.id);
    await db
      .update(assignmentTakings)
      .set({ status: "Skipped", readyForReview: false })
      .where(inArray(assignmentTakings.id, ids));
    return { updatedCount: ids.length };
  }

  const skippedIds = takings
    .filter((t) => t.status === "Skipped")
    .map((t) => t.id);
  if (skippedIds.length === 0) return { updatedCount: 0 };

  await db
    .update(assignmentTakings)
    .set({ status: "Incomplete", readyForReview: false })
    .where(inArray(assignmentTakings.id, skippedIds));
  return { updatedCount: skippedIds.length };
}
