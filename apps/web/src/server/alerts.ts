import { cache } from "react";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  budgetItems,
  courses,
  dismissedAlerts,
  lessons,
} from "@/db/schema";
import {
  buildHelpRequestAlerts,
  buildParentAlerts,
  buildRenewalAlerts,
  countLateLessons,
  type ParentAlert,
} from "@/domain/alerts";
import { listOpenHelpRequestsForParent } from "@/server/help-requests";
import { takingMatchesTab } from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import {
  lessonProgressPercent,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";
import { findUpcomingRenewals } from "@/domain/records";
import {
  loadScheduledDueDateMap,
  resolveHouseholdCourseStudents,
  resolveLessonDueDate,
} from "@/server/course-enrollments";
import { getSessionUser, listHouseholdStudents } from "@/server/profile";
import { getUserSettings } from "@/server/settings";

async function loadAlertsForParent(
  parentUserId: string,
  todayISO: string,
): Promise<ParentAlert[]> {
  const [parent, students, parentSettings] = await Promise.all([
    getSessionUser(parentUserId),
    listHouseholdStudents(parentUserId),
    getUserSettings(parentUserId),
  ]);
  if (!parent || parent.role !== "parent") return [];

  const [courseEntries, dismissedRows, budgetRows, licenseCourses, openHelpRequests] =
    await Promise.all([
      resolveHouseholdCourseStudents(parent.householdId),
      db
        .select({ alertKey: dismissedAlerts.alertKey })
        .from(dismissedAlerts)
        .where(eq(dismissedAlerts.userId, parentUserId)),
      db
        .select({
          id: budgetItems.id,
          title: budgetItems.title,
          renewalDate: budgetItems.renewalDate,
          amountCents: budgetItems.amountCents,
        })
        .from(budgetItems)
        .where(eq(budgetItems.householdId, parent.householdId)),
      db
        .select({
          id: courses.id,
          title: courses.title,
          productExpiresAt: courses.productExpiresAt,
        })
        .from(courses)
        .where(eq(courses.householdId, parent.householdId)),
      listOpenHelpRequestsForParent(parentUserId),
    ]);

  const upcomingRenewals = findUpcomingRenewals(
    [
      ...budgetRows
        .filter((b): b is typeof b & { renewalDate: string } => b.renewalDate != null)
        .map((b) => ({
          id: `budget-${b.id}`,
          title: b.title,
          source: "Budget" as const,
          renewalDate: b.renewalDate,
          amountCents: b.amountCents,
        })),
      ...licenseCourses
        .filter(
          (c): c is typeof c & { productExpiresAt: string } =>
            c.productExpiresAt != null,
        )
        .map((c) => ({
          id: `course-${c.id}`,
          title: c.title,
          source: "Course License" as const,
          renewalDate: c.productExpiresAt,
          amountCents: null,
        })),
    ],
    todayISO,
    60,
  );
  const renewalAlerts = buildRenewalAlerts(upcomingRenewals);
  const helpAlerts = buildHelpRequestAlerts(openHelpRequests);
  const dismissedKeys = new Set(dismissedRows.map((r) => r.alertKey));

  if (students.length === 0) {
    return [...helpAlerts, ...renewalAlerts].filter(
      (a) => !dismissedKeys.has(a.id),
    );
  }

  const courseIds = [...new Set(courseEntries.map((e) => e.courseId))];
  const studentIds = students.map((s) => s.id);

  const [lessonRows, takingRows] = await Promise.all([
    courseIds.length > 0
      ? db
          .select({
            id: lessons.id,
            courseId: lessons.courseId,
            dueDate: lessons.dueDate,
          })
          .from(lessons)
          .where(inArray(lessons.courseId, courseIds))
      : Promise.resolve([]),
    courseIds.length > 0
      ? db
          .select({
            studentUserId: assignmentTakings.studentUserId,
            lessonId: assignments.lessonId,
            status: assignmentTakings.status,
            graded: assignmentTakings.graded,
            readyForReview: assignmentTakings.readyForReview,
          })
          .from(assignmentTakings)
          .innerJoin(
            assignments,
            eq(assignmentTakings.assignmentId, assignments.id),
          )
          .where(
            and(
              inArray(assignments.courseId, courseIds),
              inArray(assignmentTakings.studentUserId, studentIds),
            ),
          )
      : Promise.resolve([]),
  ]);

  const scheduledMap = await loadScheduledDueDateMap(
    lessonRows.map((l) => l.id),
    studentIds,
  );

  const lessonById = new Map(lessonRows.map((l) => [l.id, l]));
  const lessonsByCourse = new Map<string, typeof lessonRows>();
  for (const lesson of lessonRows) {
    const list = lessonsByCourse.get(lesson.courseId) ?? [];
    list.push(lesson);
    lessonsByCourse.set(lesson.courseId, list);
  }

  const takingsByLessonStudent = new Map<
    string,
    Array<{ status: string; graded: boolean }>
  >();
  const readyCountByStudent = new Map<string, number>();

  for (const taking of takingRows) {
    const lesson = taking.lessonId
      ? lessonById.get(taking.lessonId)
      : undefined;
    const dueDate = resolveLessonDueDate(
      taking.lessonId,
      taking.studentUserId,
      lesson?.dueDate ?? null,
      scheduledMap,
    );

    if (
      takingMatchesTab(
        {
          readyForReview: taking.readyForReview,
          status: taking.status,
          graded: taking.graded,
          dueDate,
        },
        "ready_for_review",
        todayISO,
      )
    ) {
      readyCountByStudent.set(
        taking.studentUserId,
        (readyCountByStudent.get(taking.studentUserId) ?? 0) + 1,
      );
    }

    if (taking.lessonId) {
      const key = `${taking.lessonId}:${taking.studentUserId}`;
      const list = takingsByLessonStudent.get(key) ?? [];
      list.push({ status: taking.status, graded: taking.graded });
      takingsByLessonStudent.set(key, list);
    }
  }

  const courseEntriesByStudent = new Map<string, typeof courseEntries>();
  for (const entry of courseEntries) {
    const list = courseEntriesByStudent.get(entry.studentUserId) ?? [];
    list.push(entry);
    courseEntriesByStudent.set(entry.studentUserId, list);
  }

  const counts = students.map((student) => {
    const entries = courseEntriesByStudent.get(student.id) ?? [];
    let lateLessonCount = 0;
    for (const entry of entries) {
      const courseLessons = lessonsByCourse.get(entry.courseId) ?? [];
      const progressRows = courseLessons.map((lesson) => {
        const lt =
          takingsByLessonStudent.get(`${lesson.id}:${student.id}`) ?? [];
        const doneCount = lt.filter(takingCountsTowardLessonProgress).length;
        return {
          dueDate: resolveLessonDueDate(
            lesson.id,
            student.id,
            lesson.dueDate,
            scheduledMap,
          ),
          progressPercent: lessonProgressPercent(doneCount, lt.length),
        };
      });
      lateLessonCount += countLateLessons(progressRows, todayISO);
    }

    return {
      studentId: student.id,
      studentName: student.name,
      readyForReviewCount: readyCountByStudent.get(student.id) ?? 0,
      lateLessonCount,
    };
  });

  return [...helpAlerts, ...buildParentAlerts(counts), ...renewalAlerts].filter(
    (a) => {
      if (dismissedKeys.has(a.id)) return false;
      if (a.kind === "LATE" && !parentSettings.lateLessonsAlert) return false;
      return true;
    },
  );
}

const cachedAlertsForParent = cache(loadAlertsForParent);

export async function listAlertsForParent(
  parentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<ParentAlert[]> {
  return cachedAlertsForParent(parentUserId, todayISO);
}
