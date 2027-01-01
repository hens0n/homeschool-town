import { and, asc, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  courses,
  gradeLines,
  questions,
  studentAnswers,
  users,
} from "@/db/schema";
import { canGrantRetake } from "@/domain/assignments";
import { canStudentReviewTaking } from "@/domain/settings";
import { gradingParentContext } from "@/server/auth-context";
import { getUserSettings } from "@/server/settings";

export type StudentReviewAssessmentDto = {
  takingId: string;
  title: string;
  courseTitle: string;
  courseId: string;
  status: string;
  graded: boolean;
  totalEarned: number;
  totalPossible: number;
  questions: Array<{
    id: string;
    prompt: string;
    correctAnswer: string;
    studentAnswer: string | null;
    isCorrect: boolean | null;
    pointsPossible: number;
    pointsEarned: number;
    comment: string;
  }>;
};

export type GradeAssessmentDto = {
  takingId: string;
  assignmentId: string;
  lessonId: string | null;
  title: string;
  studentName: string;
  courseId: string;
  gradeScale: string;
  mode: "grade" | "review";
  flow: string;
  canGrantRetake: boolean;
  nextReadyTakingId: string | null;
  remainingReadyCount: number;
  questions: Array<{
    id: string;
    prompt: string;
    correctAnswer: string;
    studentAnswer: string | null;
    isCorrect: boolean | null;
    pointsPossible: number;
    pointsEarned: number;
    comment: string;
  }>;
};

export async function getGradeAssessment(
  takingId: string,
  parentUserId: string,
  mode: "grade" | "review",
): Promise<GradeAssessmentDto | null> {
  const parent = await gradingParentContext(parentUserId);
  if (!parent) {
    return null;
  }

  const [taking] = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
      title: assignments.title,
      flow: assignments.flow,
      courseId: assignments.courseId,
      gradeScale: courseGradeSettings.gradeScale,
      studentUserId: assignmentTakings.studentUserId,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .leftJoin(
      courseGradeSettings,
      eq(courses.id, courseGradeSettings.courseId),
    )
    .where(
      and(
        eq(assignmentTakings.id, takingId),
        eq(courses.householdId, parent.householdId),
      ),
    )
    .limit(1);

  if (!taking) {
    return null;
  }

  const [student] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, taking.studentUserId))
    .limit(1);

  if (!student) {
    return null;
  }

  const questionRows = await db
    .select({
      id: questions.id,
      prompt: questions.prompt,
      correctAnswer: questions.correctAnswer,
      pointsPossible: questions.pointsPossible,
    })
    .from(questions)
    .innerJoin(assignments, eq(questions.assignmentId, assignments.id))
    .innerJoin(assignmentTakings, eq(assignments.id, assignmentTakings.assignmentId))
    .where(eq(assignmentTakings.id, takingId))
    .orderBy(asc(questions.sortOrder));

  const answerRows = await db
    .select({
      questionId: studentAnswers.questionId,
      value: studentAnswers.value,
      isCorrect: studentAnswers.isCorrect,
    })
    .from(studentAnswers)
    .where(eq(studentAnswers.takingId, takingId));

  const gradeLineRows = await db
    .select({
      questionId: gradeLines.questionId,
      pointsEarned: gradeLines.pointsEarned,
      isCorrect: gradeLines.isCorrect,
      comment: gradeLines.comment,
    })
    .from(gradeLines)
    .where(eq(gradeLines.takingId, takingId));

  const answersByQuestion = new Map(
    answerRows.map((row) => [row.questionId, row]),
  );
  const gradesByQuestion = new Map(
    gradeLineRows.map((row) => [row.questionId, row]),
  );

  const mergedQuestions = questionRows.map((question) => {
    const answer = answersByQuestion.get(question.id);
    const gradeLine = gradesByQuestion.get(question.id);
    const pointsPossible = question.pointsPossible;
    const isCorrect = gradeLine?.isCorrect ?? answer?.isCorrect ?? null;
    const pointsEarned =
      gradeLine?.pointsEarned ??
      (isCorrect === true ? pointsPossible : isCorrect === false ? 0 : 0);

    return {
      id: question.id,
      prompt: question.prompt,
      correctAnswer: question.correctAnswer,
      studentAnswer: answer?.value ?? null,
      isCorrect,
      pointsPossible,
      pointsEarned,
      comment: gradeLine?.comment ?? "",
    };
  });

  const otherReadyTakings = await db
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(courses.householdId, parent.householdId),
        eq(assignmentTakings.readyForReview, true),
        eq(assignmentTakings.graded, false),
        ne(assignmentTakings.id, taking.takingId),
      ),
    )
    .orderBy(asc(assignments.title));

  return {
    takingId: taking.takingId,
    assignmentId: taking.assignmentId,
    lessonId: taking.lessonId,
    title: taking.title,
    studentName: student.name,
    courseId: taking.courseId,
    gradeScale: taking.gradeScale ?? "10-point",
    mode,
    flow: taking.flow,
    canGrantRetake: canGrantRetake(taking.flow),
    nextReadyTakingId: otherReadyTakings[0]?.id ?? null,
    remainingReadyCount: otherReadyTakings.length,
    questions: mergedQuestions,
  };
}

export async function getStudentReviewAssessment(
  takingId: string,
  studentUserId: string,
): Promise<StudentReviewAssessmentDto | null> {
  const [taking] = await db
    .select({
      takingId: assignmentTakings.id,
      title: assignments.title,
      flow: assignments.flow,
      courseId: assignments.courseId,
      courseTitle: courses.title,
      studentUserId: assignmentTakings.studentUserId,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(assignmentTakings.id, takingId),
        eq(assignmentTakings.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  if (!taking) return null;

  const settings = await getUserSettings(studentUserId);
  const reviewState = canStudentReviewTaking({
    flow: taking.flow,
    status: taking.status,
    allowImmediateReview: settings.allowImmediateReview,
    enableAllReviewByParent: settings.enableAllReviewByParent,
  });
  if (reviewState !== "review") return null;

  const [questionRows, answerRows, gradeLineRows] = await Promise.all([
    db
      .select({
        id: questions.id,
        prompt: questions.prompt,
        correctAnswer: questions.correctAnswer,
        pointsPossible: questions.pointsPossible,
      })
      .from(questions)
      .innerJoin(assignments, eq(questions.assignmentId, assignments.id))
      .innerJoin(
        assignmentTakings,
        eq(assignments.id, assignmentTakings.assignmentId),
      )
      .where(eq(assignmentTakings.id, takingId))
      .orderBy(asc(questions.sortOrder)),
    db
      .select({
        questionId: studentAnswers.questionId,
        value: studentAnswers.value,
        isCorrect: studentAnswers.isCorrect,
      })
      .from(studentAnswers)
      .where(eq(studentAnswers.takingId, takingId)),
    db
      .select({
        questionId: gradeLines.questionId,
        pointsEarned: gradeLines.pointsEarned,
        isCorrect: gradeLines.isCorrect,
        comment: gradeLines.comment,
      })
      .from(gradeLines)
      .where(eq(gradeLines.takingId, takingId)),
  ]);

  const answersByQuestion = new Map(
    answerRows.map((row) => [row.questionId, row]),
  );
  const gradesByQuestion = new Map(
    gradeLineRows.map((row) => [row.questionId, row]),
  );

  let totalEarned = 0;
  let totalPossible = 0;
  const mergedQuestions = questionRows.map((question) => {
    const answer = answersByQuestion.get(question.id);
    const gradeLine = gradesByQuestion.get(question.id);
    const pointsPossible = question.pointsPossible;
    const isCorrect = gradeLine?.isCorrect ?? answer?.isCorrect ?? null;
    const pointsEarned =
      gradeLine?.pointsEarned ??
      (isCorrect === true ? pointsPossible : isCorrect === false ? 0 : 0);
    totalEarned += pointsEarned;
    totalPossible += pointsPossible;
    return {
      id: question.id,
      prompt: question.prompt,
      correctAnswer: question.correctAnswer,
      studentAnswer: answer?.value ?? null,
      isCorrect,
      pointsPossible,
      pointsEarned,
      comment: gradeLine?.comment ?? "",
    };
  });

  return {
    takingId: taking.takingId,
    title: taking.title,
    courseTitle: taking.courseTitle,
    courseId: taking.courseId,
    status: taking.status,
    graded: taking.graded,
    totalEarned,
    totalPossible,
    questions: mergedQuestions,
  };
}

export { parseGradeSubmission } from "@/server/parse-grade-submission";
export { submitGradeAction } from "@/server/submit-grade-action";
