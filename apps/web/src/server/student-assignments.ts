import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { isAssessmentUnlocked } from "@/auth/assessment-unlock";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  lessons,
  questions,
  studentAnswers,
} from "@/db/schema";
import { studentTakingMatchesAllAssignmentsTab } from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import { isStudentAnswerCorrect } from "@/domain/grading";
import {
  canStudentReviewTaking,
  isLessonLockedByWorkAhead,
} from "@/domain/settings";
import type { StudentAllAssignmentsTab } from "@/domain/types";
import { loadUserContext } from "@/server/auth-context";
import {
  loadScheduledDueDateMap,
  resolveLessonDueDate,
} from "@/server/course-enrollments";
import {
  getRequiredAssessmentPasswordForStudent,
  getUserSettings,
} from "@/server/settings";

export type StudentAvailableItem = {
  id: string;
  title: string;
  courseTitle: string;
  href: string;
};

export type StudentAllAssignmentItem = {
  id: string;
  title: string;
  courseTitle: string;
  dueDate: string | null;
  status: string;
  graded: boolean;
  pointsEarned: number | null;
  pointsPossible: number | null;
  reviewState: "review" | "pending" | "none";
};

export type StudentTakeDto = {
  takingId: string;
  title: string;
  showTimer: boolean;
  requiresPassword: boolean;
  locked: boolean;
  questions: Array<{
    id: string;
    prompt: string;
    sortOrder: number;
    choices: string[] | null;
  }>;
};

export async function listAvailableAssessmentsForStudent(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<StudentAvailableItem[]> {
  const student = await loadUserContext(studentUserId);
  if (!student || student.role !== "student") return [];

  const [rows, settings] = await Promise.all([
    db
      .select({
        id: assignmentTakings.id,
        title: assignments.title,
        courseTitle: courses.title,
        lessonId: assignments.lessonId,
        dueDate: lessons.dueDate,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
      .where(
        and(
          eq(assignmentTakings.studentUserId, studentUserId),
          eq(assignmentTakings.status, "Incomplete"),
          eq(assignments.flow, "OnlineAssessment"),
          sql`exists (select 1 from ${questions} where ${questions.assignmentId} = ${assignments.id})`,
        ),
      ),
    getUserSettings(studentUserId),
  ]);

  const scheduledMap = settings.workAhead
    ? new Map<string, string | null>()
    : await loadScheduledDueDateMap(
        rows.map((r) => r.lessonId).filter((id): id is string => id !== null),
        [studentUserId],
      );

  return rows
    .filter((row) => {
      if (settings.workAhead) return true;
      const effectiveDue = resolveLessonDueDate(
        row.lessonId,
        studentUserId,
        row.dueDate,
        scheduledMap,
      );
      return !isLessonLockedByWorkAhead(effectiveDue, todayISO, false);
    })
    .map((row) => ({
      id: row.id,
      title: row.title,
      courseTitle: row.courseTitle,
      href: `/assessment/take/${row.id}`,
    }));
}

export async function getStudentTakeAssessment(
  takingId: string,
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<StudentTakeDto | null> {
  const [row] = await db
    .select({
      takingId: assignmentTakings.id,
      title: assignments.title,
      status: assignmentTakings.status,
      studentUserId: assignmentTakings.studentUserId,
      flow: assignments.flow,
      lessonId: assignments.lessonId,
      dueDate: lessons.dueDate,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
    .where(eq(assignmentTakings.id, takingId))
    .limit(1);

  if (
    !row ||
    row.studentUserId !== studentUserId ||
    row.status !== "Incomplete" ||
    row.flow !== "OnlineAssessment"
  ) {
    return null;
  }

  const [settings, requiredPassword] = await Promise.all([
    getUserSettings(studentUserId),
    getRequiredAssessmentPasswordForStudent(studentUserId),
  ]);

  if (!settings.workAhead && row.lessonId) {
    const scheduledMap = await loadScheduledDueDateMap(
      [row.lessonId],
      [studentUserId],
    );
    const effectiveDue = resolveLessonDueDate(
      row.lessonId,
      studentUserId,
      row.dueDate,
      scheduledMap,
    );
    if (isLessonLockedByWorkAhead(effectiveDue, todayISO, false)) {
      return null;
    }
  }

  const unlocked =
    requiredPassword === null
      ? true
      : await isAssessmentUnlocked(takingId, studentUserId, requiredPassword);

  if (!unlocked) {
    return {
      takingId: row.takingId,
      title: row.title,
      showTimer: settings.showTimer,
      requiresPassword: true,
      locked: true,
      questions: [],
    };
  }

  const questionRows = await db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      sortOrder: questions.sortOrder,
      choices: questions.choices,
    })
    .from(questions)
    .innerJoin(assignments, eq(questions.assignmentId, assignments.id))
    .innerJoin(
      assignmentTakings,
      eq(assignments.id, assignmentTakings.assignmentId),
    )
    .where(eq(assignmentTakings.id, takingId))
    .orderBy(asc(questions.sortOrder));

  return {
    takingId: row.takingId,
    title: row.title,
    showTimer: settings.showTimer,
    requiresPassword: requiredPassword !== null,
    locked: false,
    questions: questionRows.map((q) => {
      let parsedChoices: string[] | null = null;
      if (q.choices) {
        try {
          const parsed = JSON.parse(q.choices);
          if (Array.isArray(parsed) && parsed.length > 0) {
            parsedChoices = parsed.map(String);
          }
        } catch {
          parsedChoices = null;
        }
      }
      return {
        id: q.id,
        prompt: q.prompt,
        sortOrder: q.sortOrder,
        choices: parsedChoices,
      };
    }),
  };
}

export async function submitStudentAssessment(
  takingId: string,
  studentUserId: string,
  answers: Record<string, string>,
): Promise<{ ok: true; courseId: string } | { ok: false; error: string }> {
  const dto = await getStudentTakeAssessment(takingId, studentUserId);
  if (!dto) return { ok: false, error: "Assessment not available" };
  if (dto.locked) {
    return { ok: false, error: "Assessment password required" };
  }

  const courseId = await db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(assignmentTakings)
      .set({
        status: "Done",
        readyForReview: true,
        graded: false,
        completedDate: formatISODate(new Date()),
      })
      .where(
        and(
          eq(assignmentTakings.id, takingId),
          eq(assignmentTakings.studentUserId, studentUserId),
          eq(assignmentTakings.status, "Incomplete"),
        ),
      )
      .returning({
        id: assignmentTakings.id,
        assignmentId: assignmentTakings.assignmentId,
      });

    if (!claimed) {
      return null;
    }

    const [assignmentRow] = await tx
      .select({ courseId: assignments.courseId })
      .from(assignments)
      .where(eq(assignments.id, claimed.assignmentId))
      .limit(1);

    const questionRows = await tx
      .select({
        id: questions.id,
        correctAnswer: questions.correctAnswer,
      })
      .from(questions)
      .where(eq(questions.assignmentId, claimed.assignmentId));

    await tx
      .delete(studentAnswers)
      .where(eq(studentAnswers.takingId, takingId));

    if (questionRows.length > 0) {
      await tx.insert(studentAnswers).values(
        questionRows.map((q) => {
          const value = (answers[q.id] ?? "").trim();
          return {
            takingId,
            questionId: q.id,
            value,
            isCorrect: isStudentAnswerCorrect(value, q.correctAnswer),
          };
        }),
      );
    }

    return assignmentRow?.courseId ?? null;
  });

  if (!courseId) {
    return { ok: false, error: "Assessment not available" };
  }

  return { ok: true, courseId };
}

export async function listAllAssignmentsForStudentByTabs(
  studentUserId: string,
  tabs: ReadonlyArray<StudentAllAssignmentsTab>,
  todayISO: string = formatISODate(new Date()),
): Promise<Record<StudentAllAssignmentsTab, StudentAllAssignmentItem[]>> {
  const result: Record<StudentAllAssignmentsTab, StudentAllAssignmentItem[]> = {
    completed: [],
    future: [],
    late: [],
  };
  if (tabs.length === 0) return result;

  const student = await loadUserContext(studentUserId);
  if (!student || student.role !== "student") return result;

  const [rows, settings] = await Promise.all([
    db
      .select({
        id: assignmentTakings.id,
        assignmentId: assignments.id,
        title: assignments.title,
        flow: assignments.flow,
        courseTitle: courses.title,
        lessonId: assignments.lessonId,
        dueDate: lessons.dueDate,
        status: assignmentTakings.status,
        graded: assignmentTakings.graded,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
      .where(eq(assignmentTakings.studentUserId, studentUserId)),
    getUserSettings(studentUserId),
  ]);

  if (rows.length === 0) return result;

  const scheduledMap = await loadScheduledDueDateMap(
    rows
      .map((r) => r.lessonId)
      .filter((id): id is string => id !== null),
    [studentUserId],
  );

  const rowsWithDueDates = rows.map((row) => ({
    ...row,
    dueDate: resolveLessonDueDate(
      row.lessonId,
      studentUserId,
      row.dueDate,
      scheduledMap,
    ),
  }));

  const matchedByTab = new Map<
    StudentAllAssignmentsTab,
    typeof rowsWithDueDates
  >();
  const assignmentIdSet = new Set<string>();
  const takingIdSet = new Set<string>();

  for (const tab of tabs) {
    const matched = rowsWithDueDates.filter((row) =>
      studentTakingMatchesAllAssignmentsTab(
        { status: row.status, graded: row.graded, dueDate: row.dueDate },
        tab,
        todayISO,
      ),
    );
    matchedByTab.set(tab, matched);
    for (const r of matched) {
      assignmentIdSet.add(r.assignmentId);
      takingIdSet.add(r.id);
    }
  }

  const assignmentIds = [...assignmentIdSet];
  const takingIds = [...takingIdSet];

  const [questionRows, gradeRows] =
    assignmentIds.length > 0
      ? await Promise.all([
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
        ])
      : [[], []];

  const possibleByAssignment = new Map<string, number>();
  for (const q of questionRows) {
    possibleByAssignment.set(
      q.assignmentId,
      (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
    );
  }

  const earnedByTaking = new Map<string, number>();
  for (const g of gradeRows) {
    earnedByTaking.set(
      g.takingId,
      (earnedByTaking.get(g.takingId) ?? 0) + g.pointsEarned,
    );
  }

  for (const tab of tabs) {
    const matched = matchedByTab.get(tab) ?? [];
    result[tab] = matched.map((row) => ({
      id: row.id,
      title: row.title,
      courseTitle: row.courseTitle,
      dueDate: row.dueDate,
      status: row.status,
      graded: row.graded,
      pointsEarned:
        settings.allowSeeGrades && row.graded
          ? (earnedByTaking.get(row.id) ?? 0)
          : null,
      pointsPossible: settings.allowSeeGrades
        ? (possibleByAssignment.get(row.assignmentId) ?? 0)
        : null,
      reviewState: canStudentReviewTaking({
        flow: row.flow,
        status: row.status,
        allowImmediateReview: settings.allowImmediateReview,
        enableAllReviewByParent: settings.enableAllReviewByParent,
      }),
    }));
  }

  return result;
}

export async function listAllAssignmentsForStudent(
  studentUserId: string,
  tab: StudentAllAssignmentsTab,
  todayISO: string = formatISODate(new Date()),
): Promise<StudentAllAssignmentItem[]> {
  const byTab = await listAllAssignmentsForStudentByTabs(
    studentUserId,
    [tab],
    todayISO,
  );
  return byTab[tab];
}
