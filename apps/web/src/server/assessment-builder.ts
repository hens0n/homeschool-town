import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignments,
  courses,
  gradeLines,
  lessons,
  questions,
  studentAnswers,
} from "@/db/schema";
import { loadUserContext } from "@/server/auth-context";

export type BuilderQuestionDto = {
  id: string;
  sortOrder: number;
  prompt: string;
  correctAnswer: string;
  pointsPossible: number;
  choices: string[] | null;
  responseCount: number;
};

export type AssessmentBuilderDto = {
  assignmentId: string;
  assignmentTitle: string;
  flow: string;
  courseId: string;
  courseTitle: string;
  lessonId: string;
  lessonTitle: string;
  questions: BuilderQuestionDto[];
};

function parseChoices(raw: string | null): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((c) => String(c));
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAssessmentForBuilder(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
): Promise<AssessmentBuilderDto | null> {
  const parent = await loadUserContext(parentUserId);
  if (!parent || parent.role !== "parent") return null;

  const [row] = await db
    .select({
      assignmentId: assignments.id,
      assignmentTitle: assignments.title,
      flow: assignments.flow,
      courseId: courses.id,
      courseTitle: courses.title,
      lessonId: lessons.id,
      lessonTitle: lessons.title,
    })
    .from(assignments)
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .innerJoin(lessons, eq(assignments.lessonId, lessons.id))
    .where(
      and(
        eq(assignments.id, assignmentId),
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
        eq(courses.householdId, parent.householdId),
      ),
    )
    .limit(1);

  if (!row) return null;

  const questionRows = await db
    .select({
      id: questions.id,
      sortOrder: questions.sortOrder,
      prompt: questions.prompt,
      correctAnswer: questions.correctAnswer,
      pointsPossible: questions.pointsPossible,
      choices: questions.choices,
      answerCount: sql<number>`(select count(*)::int from ${studentAnswers} where ${studentAnswers.questionId} = ${questions.id})`,
      gradeCount: sql<number>`(select count(*)::int from ${gradeLines} where ${gradeLines.questionId} = ${questions.id})`,
    })
    .from(questions)
    .where(eq(questions.assignmentId, assignmentId))
    .orderBy(asc(questions.sortOrder));

  return {
    ...row,
    questions: questionRows.map((q) => ({
      id: q.id,
      sortOrder: q.sortOrder,
      prompt: q.prompt,
      correctAnswer: q.correctAnswer,
      pointsPossible: q.pointsPossible,
      choices: parseChoices(q.choices),
      responseCount: Math.max(Number(q.answerCount ?? 0), Number(q.gradeCount ?? 0)),
    })),
  };
}

export async function verifyParentAssignmentOwnership(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
): Promise<boolean> {
  const parent = await loadUserContext(parentUserId);
  if (!parent || parent.role !== "parent") return false;

  const [row] = await db
    .select({ id: assignments.id })
    .from(assignments)
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(assignments.id, assignmentId),
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
        eq(courses.householdId, parent.householdId),
      ),
    )
    .limit(1);

  return Boolean(row);
}

export async function createQuestionForAssignment(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  input: {
    prompt: string;
    correctAnswer: string;
    pointsPossible: number;
    choices: string[] | null;
  },
): Promise<{ id: string } | null> {
  const allowed = await verifyParentAssignmentOwnership(
    parentUserId,
    courseId,
    lessonId,
    assignmentId,
  );
  if (!allowed) return null;

  const [maxRow] = await db
    .select({
      maxOrder: sql<number>`coalesce(max(${questions.sortOrder}), 0)`,
    })
    .from(questions)
    .where(eq(questions.assignmentId, assignmentId));

  const nextOrder = Number(maxRow?.maxOrder ?? 0) + 1;

  const [inserted] = await db
    .insert(questions)
    .values({
      assignmentId,
      sortOrder: nextOrder,
      prompt: input.prompt,
      correctAnswer: input.correctAnswer,
      pointsPossible: input.pointsPossible,
      choices: input.choices && input.choices.length > 0 ? JSON.stringify(input.choices) : null,
    })
    .returning({ id: questions.id });

  return inserted ?? null;
}

export async function updateQuestionForAssignment(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  questionId: string,
  input: {
    prompt: string;
    correctAnswer: string;
    pointsPossible: number;
    choices: string[] | null;
  },
): Promise<boolean> {
  const allowed = await verifyParentAssignmentOwnership(
    parentUserId,
    courseId,
    lessonId,
    assignmentId,
  );
  if (!allowed) return false;

  const [updated] = await db
    .update(questions)
    .set({
      prompt: input.prompt,
      correctAnswer: input.correctAnswer,
      pointsPossible: input.pointsPossible,
      choices: input.choices && input.choices.length > 0 ? JSON.stringify(input.choices) : null,
    })
    .where(
      and(eq(questions.id, questionId), eq(questions.assignmentId, assignmentId)),
    )
    .returning({ id: questions.id });

  return Boolean(updated);
}

export async function deleteQuestionForAssignment(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  questionId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const allowed = await verifyParentAssignmentOwnership(
    parentUserId,
    courseId,
    lessonId,
    assignmentId,
  );
  if (!allowed) return { ok: false, error: "Assessment not found." };

  const [counts] = await db
    .select({
      answerCount: sql<number>`(select count(*)::int from ${studentAnswers} where ${studentAnswers.questionId} = ${questions.id})`,
      gradeCount: sql<number>`(select count(*)::int from ${gradeLines} where ${gradeLines.questionId} = ${questions.id})`,
    })
    .from(questions)
    .where(
      and(eq(questions.id, questionId), eq(questions.assignmentId, assignmentId)),
    )
    .limit(1);

  if (!counts) {
    return { ok: false, error: "Question not found." };
  }

  if (Number(counts.answerCount ?? 0) > 0 || Number(counts.gradeCount ?? 0) > 0) {
    return {
      ok: false,
      error:
        "This question already has student responses or grades and cannot be deleted.",
    };
  }

  await db
    .delete(questions)
    .where(
      and(eq(questions.id, questionId), eq(questions.assignmentId, assignmentId)),
    );

  return { ok: true };
}

export async function moveQuestionForAssignment(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  questionId: string,
  direction: "up" | "down",
): Promise<boolean> {
  const allowed = await verifyParentAssignmentOwnership(
    parentUserId,
    courseId,
    lessonId,
    assignmentId,
  );
  if (!allowed) return false;

  return db.transaction(async (tx) => {
    const ordered = await tx
      .select({ id: questions.id, sortOrder: questions.sortOrder })
      .from(questions)
      .where(eq(questions.assignmentId, assignmentId))
      .orderBy(asc(questions.sortOrder));

    const idx = ordered.findIndex((q) => q.id === questionId);
    if (idx === -1) return false;
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= ordered.length) return true;

    const current = ordered[idx];
    const target = ordered[swapIdx];
    const reordered = [...ordered];
    reordered[idx] = target;
    reordered[swapIdx] = current;

    for (let i = 0; i < reordered.length; i++) {
      await tx
        .update(questions)
        .set({ sortOrder: i + 1 })
        .where(eq(questions.id, reordered[i].id));
    }
    return true;
  });
}
