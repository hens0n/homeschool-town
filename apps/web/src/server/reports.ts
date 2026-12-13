import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  lessonVideoProgress,
  lessons,
  questions,
  users,
} from "@/db/schema";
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

  const courseWhere = studentId
    ? and(
        eq(courses.householdId, parent.householdId),
        eq(courses.studentUserId, studentId),
      )
    : eq(courses.householdId, parent.householdId);

  const lessonRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      courseId: courses.id,
      courseTitle: courses.title,
      studentName: users.name,
      dueDate: lessons.dueDate,
      sortOrder: lessons.sortOrder,
      videoTitle: lessons.videoTitle,
      videoDurationSeconds: lessons.videoDurationSeconds,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .innerJoin(users, eq(courses.studentUserId, users.id))
    .where(
      and(
        courseWhere,
        gte(lessons.dueDate, from),
        lte(lessons.dueDate, to),
      ),
    )
    .orderBy(asc(lessons.dueDate), asc(courses.title), asc(lessons.sortOrder));

  if (lessonRows.length === 0) {
    return { lessons: [], assignments: [], videos: [] };
  }

  const lessonIds = lessonRows.map((l) => l.id);

  const takingRows = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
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

  const takingsByLesson = new Map<
    string,
    { status: string; graded: boolean }[]
  >();
  for (const row of takingRows) {
    if (!row.lessonId) continue;
    const list = takingsByLesson.get(row.lessonId) ?? [];
    list.push({ status: row.status, graded: row.graded });
    takingsByLesson.set(row.lessonId, list);
  }

  const lessonById = new Map(lessonRows.map((l) => [l.id, l]));

  const reportLessons: ReportLessonRow[] = lessonRows.map((lesson) => {
    const lessonTakings = takingsByLesson.get(lesson.id) ?? [];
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
      const lesson = row.lessonId ? lessonById.get(row.lessonId) : undefined;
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
      watchCount: lessonVideoProgress.watchCount,
      watchSeconds: lessonVideoProgress.watchSeconds,
      highestCompletionPct: lessonVideoProgress.highestCompletionPct,
    })
    .from(lessonVideoProgress)
    .where(inArray(lessonVideoProgress.lessonId, lessonIds));

  const videoByLesson = new Map(
    videoProgressRows.map((v) => [v.lessonId, v]),
  );

  const reportVideos: ReportVideoRow[] = lessonRows
    .filter((l) => Boolean(l.videoTitle) || videoByLesson.has(l.id))
    .map((l) => {
      const vp = videoByLesson.get(l.id);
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
