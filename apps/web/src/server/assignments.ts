import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  lessons,
  questions,
  users,
} from "@/db/schema";
import { distributePointsAcrossQuestions } from "@/domain/grading";
import type { AssignmentsTab } from "@/domain/types";
import {
  assignmentEditLessonHref,
  canSkipAssignmentRow,
  canUnskipAssignmentRow,
  isGradeableFlow,
  takingActionLabel,
  takingMatchesTab,
} from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import {
  loadScheduledDueDateMap,
  resolveLessonDueDate,
} from "@/server/course-enrollments";

export { takingActionLabel, takingMatchesTab } from "@/domain/assignments";

export type ParentTakingListItem = {
  id: string;
  title: string;
  studentName: string;
  courseTitle: string;
  pointsEarned?: number | null;
  pointsPossible?: number | null;
  action?: { href: string; label: "Review" | "Grade" };
  canSkip?: boolean;
  canUnskip?: boolean;
  editLessonHref?: string;
};

export async function listTakingsForParentByTabs(
  parentUserId: string,
  tabs: ReadonlyArray<AssignmentsTab>,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<Record<AssignmentsTab, ParentTakingListItem[]>> {
  const result: Record<AssignmentsTab, ParentTakingListItem[]> = {
    ready_for_review: [],
    completed: [],
    future: [],
    late: [],
    skipped: [],
  };
  if (tabs.length === 0) return result;

  const [parent] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);

  if (!parent) return result;

  const rows = await db
    .select({
      id: assignmentTakings.id,
      assignmentId: assignments.id,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
      readyForReview: assignmentTakings.readyForReview,
      title: assignments.title,
      flow: assignments.flow,
      courseId: assignments.courseId,
      lessonId: assignments.lessonId,
      dueDate: lessons.dueDate,
      studentName: users.name,
      courseTitle: courses.title,
      studentUserId: assignmentTakings.studentUserId,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .innerJoin(users, eq(assignmentTakings.studentUserId, users.id))
    .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
    .where(
      studentUserId
        ? and(
            eq(courses.householdId, parent.householdId),
            eq(assignmentTakings.studentUserId, studentUserId),
          )
        : eq(courses.householdId, parent.householdId),
    );

  if (rows.length === 0) return result;

  const lessonIds = rows
    .map((r) => r.lessonId)
    .filter((id): id is string => id !== null);
  const studentIds = rows.map((r) => r.studentUserId);
  const scheduledMap = await loadScheduledDueDateMap(lessonIds, studentIds);

  const matchedByTab = new Map<AssignmentsTab, typeof rows>();
  const matchedAssignmentIds = new Set<string>();
  const matchedTakingIds = new Set<string>();

  for (const tab of tabs) {
    const matched = rows.filter((row) =>
      takingMatchesTab(
        {
          readyForReview: row.readyForReview,
          status: row.status,
          graded: row.graded,
          dueDate: resolveLessonDueDate(
            row.lessonId,
            row.studentUserId,
            row.dueDate,
            scheduledMap,
          ),
        },
        tab,
        todayISO,
      ),
    );
    matchedByTab.set(tab, matched);
    for (const r of matched) {
      matchedAssignmentIds.add(r.assignmentId);
      matchedTakingIds.add(r.id);
    }
  }

  const assignmentIds = [...matchedAssignmentIds];
  const takingIds = [...matchedTakingIds];

  const [possibleRows, earnedRows] =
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
  for (const row of possibleRows) {
    possibleByAssignment.set(
      row.assignmentId,
      (possibleByAssignment.get(row.assignmentId) ?? 0) + row.pointsPossible,
    );
  }

  const earnedByTaking = new Map<string, number>();
  for (const row of earnedRows) {
    earnedByTaking.set(
      row.takingId,
      (earnedByTaking.get(row.takingId) ?? 0) + row.pointsEarned,
    );
  }

  for (const tab of tabs) {
    const matched = matchedByTab.get(tab) ?? [];
    result[tab] = matched.map((row) => {
      const possible = possibleByAssignment.get(row.assignmentId) ?? null;
      const item: ParentTakingListItem = {
        id: row.id,
        title: row.title,
        studentName: row.studentName,
        courseTitle: row.courseTitle,
        pointsEarned: row.graded ? (earnedByTaking.get(row.id) ?? 0) : null,
        pointsPossible: possible,
      };

      if (isGradeableFlow(row.flow)) {
        item.action = {
          href: `/assessment/review/${row.id}`,
          label: takingActionLabel({ status: row.status, graded: row.graded }),
        };
      }

      if (
        canSkipAssignmentRow({
          status: row.status,
          graded: row.graded,
          tab,
        })
      ) {
        item.canSkip = true;
      }

      if (
        canUnskipAssignmentRow({
          status: row.status,
          tab,
        })
      ) {
        item.canUnskip = true;
      }

      const editLessonHref = assignmentEditLessonHref({
        courseId: row.courseId,
        lessonId: row.lessonId,
        status: row.status,
        graded: row.graded,
        tab,
      });
      if (editLessonHref) item.editLessonHref = editLessonHref;

      return item;
    });
  }

  return result;
}

export async function listTakingsForParent(
  parentUserId: string,
  tab: AssignmentsTab,
  studentUserId?: string | null,
): Promise<ParentTakingListItem[]> {
  const byTab = await listTakingsForParentByTabs(
    parentUserId,
    [tab],
    studentUserId,
  );
  return byTab[tab];
}

export async function saveInlineGradesForParent(
  parentUserId: string,
  updates: Array<{ takingId: string; pointsEarned: number }>,
): Promise<void> {
  const [parent] = await db
    .select({
      householdId: users.householdId,
      role: users.role,
      canGrade: users.canGrade,
    })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);

  if (!parent || parent.role !== "parent" || !parent.canGrade) return;

  await db.transaction(async (tx) => {
    for (const update of updates) {
      const [taking] = await tx
        .select({
          id: assignmentTakings.id,
          assignmentId: assignmentTakings.assignmentId,
        })
        .from(assignmentTakings)
        .innerJoin(
          assignments,
          eq(assignmentTakings.assignmentId, assignments.id),
        )
        .innerJoin(courses, eq(assignments.courseId, courses.id))
        .where(
          and(
            eq(assignmentTakings.id, update.takingId),
            eq(courses.householdId, parent.householdId),
          ),
        )
        .limit(1);

      if (!taking) continue;

      const questionRows = await tx
        .select({
          id: questions.id,
          pointsPossible: questions.pointsPossible,
        })
        .from(questions)
        .where(eq(questions.assignmentId, taking.assignmentId))
        .orderBy(asc(questions.sortOrder));

      if (questionRows.length === 0) continue;

      const distributed = distributePointsAcrossQuestions(
        questionRows,
        update.pointsEarned,
      );

      await tx.delete(gradeLines).where(eq(gradeLines.takingId, taking.id));

      await tx.insert(gradeLines).values(
        distributed.map((line) => ({
          takingId: taking.id,
          questionId: line.questionId,
          pointsEarned: line.pointsEarned,
          isCorrect: line.isCorrect,
        })),
      );

      await tx
        .update(assignmentTakings)
        .set({
          graded: true,
          readyForReview: false,
          status: "Done",
        })
        .where(eq(assignmentTakings.id, taking.id));
    }
  });
}
