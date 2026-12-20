import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  gradeLines,
  lessonSchedules,
  lessonVideoProgress,
  lessons,
  questions,
  users,
} from "@/db/schema";
import { resolveHouseholdCourseStudents } from "@/server/course-enrollments";
import {
  lessonProgressPercent,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";
import { computeCurrentGrade, formatCurrentGrade } from "@/domain/gradebook";
import {
  monthDateRange,
  type ReportAssignmentRow,
  type ReportLessonRow,
  type ReportVideoRow,
} from "@/domain/reports";

export type ParentMonthReport = {
  lessons: ReportLessonRow[];
  assignments: ReportAssignmentRow[];
  videos: ReportVideoRow[];
};

export async function getParentMonthReport(
  parentUserId: string,
  month: string,
  studentId?: string | null,
): Promise<ParentMonthReport> {
  const { from, to } = monthDateRange(month);
  return getParentDateRangeReport(parentUserId, from, to, studentId);
}

export async function getParentDateRangeReport(
  parentUserId: string,
  from: string,
  to: string,
  studentId?: string | null,
): Promise<ParentMonthReport> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);

  if (!parent || parent.role !== "parent") {
    return { lessons: [], assignments: [], videos: [] };
  }

  const effectiveEntries = await resolveHouseholdCourseStudents(
    parent.householdId,
    { studentUserId: studentId },
  );
  if (effectiveEntries.length === 0) {
    return { lessons: [], assignments: [], videos: [] };
  }

  const enrollmentEntries = effectiveEntries.filter(
    (e): e is typeof e & { enrollmentId: string } => e.enrollmentId !== null,
  );
  const legacyEntries = effectiveEntries.filter((e) => e.source === "legacy");

  type ReportLessonEntry = {
    id: string;
    title: string;
    courseId: string;
    courseTitle: string;
    studentUserId: string;
    studentName: string;
    dueDate: string | null;
    sortOrder: number;
    videoTitle: string | null;
    videoDurationSeconds: number | null;
  };

  const entryByEnrollment = new Map(
    enrollmentEntries.map((e) => [e.enrollmentId, e]),
  );
  const legacyByCourse = new Map(legacyEntries.map((e) => [e.courseId, e]));

  const [scheduledRows, legacyRows] = await Promise.all([
    enrollmentEntries.length > 0
      ? db
          .select({
            id: lessons.id,
            title: lessons.title,
            courseId: lessons.courseId,
            enrollmentId: lessonSchedules.enrollmentId,
            dueDate: lessonSchedules.dueDate,
            sortOrder: lessons.sortOrder,
            videoTitle: lessons.videoTitle,
            videoDurationSeconds: lessons.videoDurationSeconds,
          })
          .from(lessonSchedules)
          .innerJoin(lessons, eq(lessonSchedules.lessonId, lessons.id))
          .where(
            and(
              inArray(
                lessonSchedules.enrollmentId,
                enrollmentEntries.map((e) => e.enrollmentId),
              ),
              gte(lessonSchedules.dueDate, from),
              lte(lessonSchedules.dueDate, to),
            ),
          )
      : Promise.resolve([]),
    legacyEntries.length > 0
      ? db
          .select({
            id: lessons.id,
            title: lessons.title,
            courseId: lessons.courseId,
            dueDate: lessons.dueDate,
            sortOrder: lessons.sortOrder,
            videoTitle: lessons.videoTitle,
            videoDurationSeconds: lessons.videoDurationSeconds,
          })
          .from(lessons)
          .where(
            and(
              inArray(
                lessons.courseId,
                legacyEntries.map((e) => e.courseId),
              ),
              gte(lessons.dueDate, from),
              lte(lessons.dueDate, to),
            ),
          )
      : Promise.resolve([]),
  ]);

  const lessonRows: ReportLessonEntry[] = [
    ...scheduledRows.flatMap((row) => {
      const entry = entryByEnrollment.get(row.enrollmentId);
      if (!entry) return [];
      return [
        {
          id: row.id,
          title: row.title,
          courseId: row.courseId,
          courseTitle: entry.courseTitle,
          studentUserId: entry.studentUserId,
          studentName: entry.studentName,
          dueDate: row.dueDate,
          sortOrder: row.sortOrder,
          videoTitle: row.videoTitle,
          videoDurationSeconds: row.videoDurationSeconds,
        },
      ];
    }),
    ...legacyRows.flatMap((row) => {
      const entry = legacyByCourse.get(row.courseId);
      if (!entry) return [];
      return [
        {
          id: row.id,
          title: row.title,
          courseId: row.courseId,
          courseTitle: entry.courseTitle,
          studentUserId: entry.studentUserId,
          studentName: entry.studentName,
          dueDate: row.dueDate,
          sortOrder: row.sortOrder,
          videoTitle: row.videoTitle,
          videoDurationSeconds: row.videoDurationSeconds,
        },
      ];
    }),
  ].sort(
    (a, b) =>
      (a.dueDate ?? "").localeCompare(b.dueDate ?? "") ||
      a.courseTitle.localeCompare(b.courseTitle) ||
      a.sortOrder - b.sortOrder,
  );

  if (lessonRows.length === 0) {
    return { lessons: [], assignments: [], videos: [] };
  }

  const lessonIds = [...new Set(lessonRows.map((l) => l.id))];

  const takingRows = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
      studentUserId: assignmentTakings.studentUserId,
      title: assignments.title,
      flow: assignments.flow,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
      readyForReview: assignmentTakings.readyForReview,
    })
    .from(assignments)
    .innerJoin(
      assignmentTakings,
      eq(assignmentTakings.assignmentId, assignments.id),
    )
    .where(inArray(assignments.lessonId, lessonIds))
    .orderBy(asc(assignments.title));

  const gradedTakingIds = takingRows
    .filter((t) => t.graded)
    .map((t) => t.takingId);
  const gradedAssignmentIds = takingRows
    .filter((t) => t.graded)
    .map((t) => t.assignmentId);

  const [earnedRows, possibleRows] =
    gradedTakingIds.length > 0
      ? await Promise.all([
          db
            .select({
              takingId: gradeLines.takingId,
              pointsEarned: gradeLines.pointsEarned,
            })
            .from(gradeLines)
            .where(inArray(gradeLines.takingId, gradedTakingIds)),
          db
            .select({
              assignmentId: questions.assignmentId,
              pointsPossible: questions.pointsPossible,
            })
            .from(questions)
            .where(inArray(questions.assignmentId, gradedAssignmentIds)),
        ])
      : [[], []];

  const earnedByTaking = new Map<string, number>();
  for (const row of earnedRows) {
    earnedByTaking.set(
      row.takingId,
      (earnedByTaking.get(row.takingId) ?? 0) + row.pointsEarned,
    );
  }

  const possibleByAssignment = new Map<string, number>();
  for (const row of possibleRows) {
    possibleByAssignment.set(
      row.assignmentId,
      (possibleByAssignment.get(row.assignmentId) ?? 0) + row.pointsPossible,
    );
  }

  const takingsByLessonStudent = new Map<
    string,
    { status: string; graded: boolean }[]
  >();
  for (const row of takingRows) {
    if (!row.lessonId) continue;
    const key = `${row.lessonId}:${row.studentUserId}`;
    const list = takingsByLessonStudent.get(key) ?? [];
    list.push({ status: row.status, graded: row.graded });
    takingsByLessonStudent.set(key, list);
  }

  const lessonByKey = new Map(
    lessonRows.map((l) => [`${l.id}:${l.studentUserId}`, l]),
  );

  const reportLessons: ReportLessonRow[] = lessonRows.map((lesson) => {
    const lessonTakings =
      takingsByLessonStudent.get(`${lesson.id}:${lesson.studentUserId}`) ?? [];
    const doneCount = lessonTakings.filter(
      takingCountsTowardLessonProgress,
    ).length;
    const percent = lessonProgressPercent(doneCount, lessonTakings.length) ?? 0;
    return {
      id: lesson.id,
      title: lesson.title,
      courseId: lesson.courseId,
      courseTitle: lesson.courseTitle,
      studentName: lesson.studentName,
      dueDate: lesson.dueDate ?? from,
      progressPercent: percent,
    };
  });

  const reportAssignments: ReportAssignmentRow[] = takingRows
    .map((row): ReportAssignmentRow | null => {
      const lesson = row.lessonId
        ? lessonByKey.get(`${row.lessonId}:${row.studentUserId}`)
        : undefined;
      if (!lesson) return null;

      let gradeLabel: string;
      if (row.graded) {
        const earned = earnedByTaking.get(row.takingId) ?? 0;
        const possible = possibleByAssignment.get(row.assignmentId) ?? 0;
        const pct = computeCurrentGrade([{ earned, possible }]);
        gradeLabel = formatCurrentGrade(pct);
      } else if (row.status === "Skipped") {
        gradeLabel = "Skipped";
      } else if (row.readyForReview) {
        gradeLabel = "Ready for Review";
      } else {
        gradeLabel = row.status;
      }

      return {
        takingId: row.takingId,
        title: row.title,
        courseId: lesson.courseId,
        courseTitle: lesson.courseTitle,
        studentName: lesson.studentName,
        dueDate: lesson.dueDate ?? from,
        flow: row.flow,
        gradeLabel,
      };
    })
    .filter((row): row is ReportAssignmentRow => row !== null);

  const videoProgressRows = await db
    .select({
      lessonId: lessonVideoProgress.lessonId,
      studentUserId: lessonVideoProgress.studentUserId,
      watchCount: lessonVideoProgress.watchCount,
      watchSeconds: lessonVideoProgress.watchSeconds,
      highestCompletionPct: lessonVideoProgress.highestCompletionPct,
    })
    .from(lessonVideoProgress)
    .where(inArray(lessonVideoProgress.lessonId, lessonIds));

  const videoByLessonStudent = new Map(
    videoProgressRows.map((v) => [`${v.lessonId}:${v.studentUserId}`, v]),
  );

  const reportVideos: ReportVideoRow[] = lessonRows
    .filter(
      (l) =>
        Boolean(l.videoTitle) ||
        videoByLessonStudent.has(`${l.id}:${l.studentUserId}`),
    )
    .map((l) => {
      const vp = videoByLessonStudent.get(`${l.id}:${l.studentUserId}`);
      return {
        lessonId: l.id,
        title: l.title,
        videoTitle: l.videoTitle ?? `Watch Video — ${l.title}`,
        courseId: l.courseId,
        courseTitle: l.courseTitle,
        studentName: l.studentName,
        dueDate: l.dueDate ?? from,
        watchCount: vp?.watchCount ?? 0,
        watchSeconds: vp?.watchSeconds ?? 0,
        durationSeconds: l.videoDurationSeconds ?? 600,
        highestCompletionPct: vp?.highestCompletionPct ?? 0,
      };
    });

  return {
    lessons: reportLessons,
    assignments: reportAssignments,
    videos: reportVideos,
  };
}
