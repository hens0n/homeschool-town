export type LessonListRow = {
  id: string;
  title: string;
  sortOrder: number;
  dueLabel: string | null;
};

export function sortLessonsByOrder<T extends { sortOrder: number }>(
  rows: T[],
): T[] {
  return [...rows].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function takingCountsTowardLessonProgress(taking: {
  status: string;
  graded: boolean;
}): boolean {
  return (
    taking.graded ||
    taking.status === "Done" ||
    taking.status === "Skipped"
  );
}

/** null when there are no assignments on the lesson. */
export function lessonProgressPercent(
  doneCount: number,
  totalCount: number,
): number | null {
  if (totalCount <= 0) return null;
  return Math.round((100 * doneCount) / totalCount);
}

/** First unfinished lesson, or the first lesson when every lesson is finished. */
export function courseResumeLessonHref(
  courseId: string,
  lessons: Array<{ id: string; progressPercent: number | null }>,
): string | null {
  if (lessons.length === 0) return null;
  const target =
    lessons.find((lesson) => lesson.progressPercent !== 100) ?? lessons[0];
  return `/courses/${courseId}/${target.id}`;
}

export function courseWeekLabel(currentWeek: number, totalWeeks: number): string {
  return `Course Week ${currentWeek} of ${totalWeeks}`;
}

export function adjacentLessonHrefs(
  courseId: string,
  lessons: Array<{ id: string }>,
  lessonId: string,
): { previousHref: string | null; nextHref: string | null } {
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index < 0) return { previousHref: null, nextHref: null };
  const previous = lessons[index - 1];
  const next = lessons[index + 1];
  return {
    previousHref: previous ? `/courses/${courseId}/${previous.id}` : null,
    nextHref: next ? `/courses/${courseId}/${next.id}` : null,
  };
}

export function lessonProgressLabel(percent: number | null): string {
  if (percent == null) return "Lesson Progress —";
  return `Lesson Progress ${percent}%`;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function lessonDueLine(
  dueLabel: string | null,
  dueDate: string | null,
): string | null {
  const date = dueDate
    ? `${SHORT_MONTHS[Number(dueDate.slice(5, 7)) - 1]} ${Number(dueDate.slice(8, 10))}`
    : null;
  if (dueLabel && date) return `${dueLabel}, ${date}`;
  return dueLabel ?? date;
}

/** 1-based week from the first unfinished lesson; last week when all finished. */
export function courseWeekNumbers(
  lessons: Array<{ progressPercent: number | null }>,
): { current: number; total: number } | null {
  if (lessons.length === 0) return null;
  const unfinishedIndex = lessons.findIndex(
    (lesson) => lesson.progressPercent !== 100,
  );
  return {
    current: unfinishedIndex === -1 ? lessons.length : unfinishedIndex + 1,
    total: lessons.length,
  };
}

export function selectTakingIdsForSkipChange(
  takings: ReadonlyArray<{ id: string; status: string; graded: boolean }>,
  skip: boolean,
): string[] {
  if (skip) {
    return takings
      .filter(
        (t) =>
          !t.graded &&
          t.status !== "Done" &&
          t.status !== "Skipped" &&
          t.status !== "Locked",
      )
      .map((t) => t.id);
  }
  return takings.filter((t) => t.status === "Skipped").map((t) => t.id);
}

export function partitionCoursesForStudentDeletion(
  ownedLegacyCourses: ReadonlyArray<{
    id: string;
    enrollmentStudentIds: ReadonlyArray<string>;
  }>,
  deletedStudentId: string,
): { deleteCourseIds: string[]; clearLegacyStudentCourseIds: string[] } {
  const deleteCourseIds: string[] = [];
  const clearLegacyStudentCourseIds: string[] = [];
  for (const course of ownedLegacyCourses) {
    const hasOtherEnrolledStudent = course.enrollmentStudentIds.some(
      (id) => id !== deletedStudentId,
    );
    if (hasOtherEnrolledStudent) {
      clearLegacyStudentCourseIds.push(course.id);
    } else {
      deleteCourseIds.push(course.id);
    }
  }
  return { deleteCourseIds, clearLegacyStudentCourseIds };
}

export type EffectiveCourseStudentEntry = {
  courseId: string;
  courseTitle: string;
  studentUserId: string;
  studentName: string;
  enrollmentId: string | null;
  source: "enrollment" | "legacy";
};

export function resolveEffectiveCourseStudents(
  courseRows: ReadonlyArray<{
    id: string;
    title: string;
    legacyStudentUserId: string | null;
    legacyStudentName: string | null;
  }>,
  enrollmentRows: ReadonlyArray<{
    enrollmentId: string;
    courseId: string;
    studentUserId: string;
    studentName: string;
  }>,
  studentUserIdFilter?: string | null,
): EffectiveCourseStudentEntry[] {
  const enrollmentsByCourse = new Map<
    string,
    Array<{
      enrollmentId: string;
      courseId: string;
      studentUserId: string;
      studentName: string;
    }>
  >();
  for (const row of enrollmentRows) {
    const list = enrollmentsByCourse.get(row.courseId) ?? [];
    list.push(row);
    enrollmentsByCourse.set(row.courseId, list);
  }

  const entries: EffectiveCourseStudentEntry[] = [];
  for (const course of courseRows) {
    const courseEnr = enrollmentsByCourse.get(course.id);
    if (courseEnr && courseEnr.length > 0) {
      for (const enr of courseEnr) {
        if (
          studentUserIdFilter &&
          enr.studentUserId !== studentUserIdFilter
        ) {
          continue;
        }
        entries.push({
          courseId: course.id,
          courseTitle: course.title,
          studentUserId: enr.studentUserId,
          studentName: enr.studentName,
          enrollmentId: enr.enrollmentId,
          source: "enrollment",
        });
      }
    } else if (course.legacyStudentUserId && course.legacyStudentName) {
      if (
        studentUserIdFilter &&
        course.legacyStudentUserId !== studentUserIdFilter
      ) {
        continue;
      }
      entries.push({
        courseId: course.id,
        courseTitle: course.title,
        studentUserId: course.legacyStudentUserId,
        studentName: course.legacyStudentName,
        enrollmentId: null,
        source: "legacy",
      });
    }
  }
  return entries;
}

export function resolveLessonDueDate(
  lessonId: string | null,
  studentUserId: string | null,
  fallbackDueDate: string | null,
  scheduledMap: ReadonlyMap<string, string | null>,
): string | null {
  if (!lessonId || !studentUserId) return fallbackDueDate;
  const key = `${lessonId}:${studentUserId}`;
  return scheduledMap.has(key)
    ? (scheduledMap.get(key) ?? null)
    : fallbackDueDate;
}

export function planLegacyCourseStudentReassignment(input: {
  previousStudentUserId: string | null;
  nextStudentUserId: string | null;
  assignmentIds: ReadonlyArray<string>;
  enrollmentCount: number;
  existingTakings: ReadonlyArray<{
    id: string;
    assignmentId: string;
    studentUserId: string;
  }>;
}): {
  reassignTakingIds: string[];
  createMissingForStudentId: string | null;
  missingAssignmentIds: string[];
} {
  const {
    previousStudentUserId,
    nextStudentUserId,
    assignmentIds,
    enrollmentCount,
    existingTakings,
  } = input;

  if (!nextStudentUserId || nextStudentUserId === previousStudentUserId) {
    return {
      reassignTakingIds: [],
      createMissingForStudentId: null,
      missingAssignmentIds: [],
    };
  }

  const nextStudentAssignmentIds = new Set(
    existingTakings
      .filter((t) => t.studentUserId === nextStudentUserId)
      .map((t) => t.assignmentId),
  );

  // Only reassign legacy takings for strictly single-student (non-enrolled)
  // courses where the target student has no existing takings yet.
  const canReassignLegacy =
    enrollmentCount === 0 &&
    previousStudentUserId !== null &&
    nextStudentAssignmentIds.size === 0;

  if (canReassignLegacy) {
    const previousTakings = existingTakings.filter(
      (t) => t.studentUserId === previousStudentUserId,
    );
    const reassignedAssignmentIds = new Set(
      previousTakings.map((t) => t.assignmentId),
    );
    const missingAssignmentIds = assignmentIds.filter(
      (id) => !reassignedAssignmentIds.has(id),
    );
    return {
      reassignTakingIds: previousTakings.map((t) => t.id),
      createMissingForStudentId:
        missingAssignmentIds.length > 0 ? nextStudentUserId : null,
      missingAssignmentIds,
    };
  }

  const missingAssignmentIds = assignmentIds.filter(
    (id) => !nextStudentAssignmentIds.has(id),
  );
  return {
    reassignTakingIds: [],
    createMissingForStudentId:
      missingAssignmentIds.length > 0 ? nextStudentUserId : null,
    missingAssignmentIds,
  };
}
