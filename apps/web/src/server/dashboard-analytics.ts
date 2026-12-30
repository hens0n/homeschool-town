import { and, eq, gte, inArray, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  extracurricularLogs,
  fieldTrips,
  gradeLines,
  lessonVideoProgress,
  lessons,
  questions,
  readingLogs,
} from "@/db/schema";
import { formatISODate } from "@/domain/calendar";
import { addDaysISO } from "@/domain/dashboard";
import {
  buildGradeTrendSeries,
  buildWeeklyInstructionalHours,
  startOfWeekMondayISO,
  type GradeTrendRecord,
  type GradeTrendSummary,
  type WeeklyHoursSummary,
} from "@/domain/dashboard-analytics";
import { getSessionUser, listHouseholdStudents } from "@/server/profile";

export type ParentDashboardAnalytics = {
  weeklyHours: WeeklyHoursSummary;
  gradeTrend: GradeTrendSummary;
};

const FALLBACK_COMPLETED_ASSIGNMENT_SECONDS = 1800;

export async function loadParentDashboardAnalytics(
  parentUserId: string,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<ParentDashboardAnalytics> {
  const [parent, allStudents] = await Promise.all([
    getSessionUser(parentUserId),
    listHouseholdStudents(parentUserId),
  ]);

  const students = studentUserId
    ? allStudents.filter((s) => s.id === studentUserId)
    : allStudents;

  if (!parent || parent.role !== "parent" || students.length === 0) {
    return {
      weeklyHours: buildWeeklyInstructionalHours({
        todayISO,
        lessonEvents: [],
        videoEvents: [],
        readingEvents: [],
        tripEvents: [],
        activityEvents: [],
      }),
      gradeTrend: buildGradeTrendSeries({
        todayISO,
        students: [],
        records: [],
      }),
    };
  }

  const studentIds = students.map((s) => s.id);
  const currentMonday = startOfWeekMondayISO(todayISO);
  const hoursStartISO = addDaysISO(currentMonday, -7 * 6);
  const hoursStartTimestamp = new Date(`${hoursStartISO}T00:00:00.000Z`);

  const [
    completedTakings,
    videoRows,
    readingRows,
    tripRows,
    activityRows,
    gradedTakings,
  ] = await Promise.all([
    db
      .select({
        completedDate: assignmentTakings.completedDate,
        expectedDurationSeconds: assignments.expectedDurationSeconds,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .where(
        and(
          eq(courses.householdId, parent.householdId),
          inArray(assignmentTakings.studentUserId, studentIds),
          inArray(assignmentTakings.status, ["Done", "Submitted"]),
          gte(assignmentTakings.completedDate, hoursStartISO),
          lte(assignmentTakings.completedDate, todayISO),
        ),
      ),
    db
      .select({
        updatedAt: lessonVideoProgress.updatedAt,
        watchSeconds: lessonVideoProgress.watchSeconds,
      })
      .from(lessonVideoProgress)
      .innerJoin(lessons, eq(lessonVideoProgress.lessonId, lessons.id))
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .where(
        and(
          eq(courses.householdId, parent.householdId),
          inArray(lessonVideoProgress.studentUserId, studentIds),
          gte(lessonVideoProgress.updatedAt, hoursStartTimestamp),
        ),
      ),
    db
      .select({
        dateFinished: readingLogs.dateFinished,
        minutesRead: readingLogs.minutesRead,
      })
      .from(readingLogs)
      .where(
        and(
          eq(readingLogs.householdId, parent.householdId),
          inArray(readingLogs.studentUserId, studentIds),
          gte(readingLogs.dateFinished, hoursStartISO),
          lte(readingLogs.dateFinished, todayISO),
        ),
      ),
    db
      .select({
        studentUserId: fieldTrips.studentUserId,
        tripDate: fieldTrips.tripDate,
        hours: fieldTrips.hours,
      })
      .from(fieldTrips)
      .where(
        and(
          eq(fieldTrips.householdId, parent.householdId),
          gte(fieldTrips.tripDate, hoursStartISO),
          lte(fieldTrips.tripDate, todayISO),
          studentUserId
            ? or(
                eq(fieldTrips.studentUserId, studentUserId),
                isNull(fieldTrips.studentUserId),
              )
            : undefined,
        ),
      ),
    db
      .select({
        activityDate: extracurricularLogs.activityDate,
        hours: extracurricularLogs.hours,
      })
      .from(extracurricularLogs)
      .where(
        and(
          eq(extracurricularLogs.householdId, parent.householdId),
          inArray(extracurricularLogs.studentUserId, studentIds),
          gte(extracurricularLogs.activityDate, hoursStartISO),
          lte(extracurricularLogs.activityDate, todayISO),
        ),
      ),
    db
      .select({
        takingId: assignmentTakings.id,
        assignmentId: assignmentTakings.assignmentId,
        studentUserId: assignmentTakings.studentUserId,
        completedDate: assignmentTakings.completedDate,
        lessonDueDate: lessons.dueDate,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
      .where(
        and(
          eq(courses.householdId, parent.householdId),
          inArray(assignmentTakings.studentUserId, studentIds),
          eq(assignmentTakings.graded, true),
        ),
      ),
  ]);

  const weeklyHours = buildWeeklyInstructionalHours({
    todayISO,
    lessonEvents: completedTakings
      .filter((t): t is typeof t & { completedDate: string } => t.completedDate != null)
      .map((t) => ({
        dateISO: t.completedDate,
        seconds:
          t.expectedDurationSeconds && t.expectedDurationSeconds > 0
            ? t.expectedDurationSeconds
            : FALLBACK_COMPLETED_ASSIGNMENT_SECONDS,
      })),
    videoEvents: videoRows.map((v) => ({
      dateISO: formatISODate(v.updatedAt),
      seconds: v.watchSeconds,
    })),
    readingEvents: readingRows.map((r) => ({
      dateISO: r.dateFinished,
      minutes: r.minutesRead,
    })),
    tripEvents: tripRows
      .filter((t) => !studentUserId || t.studentUserId == null || t.studentUserId === studentUserId)
      .map((t) => ({
        dateISO: t.tripDate,
        hours: t.hours,
      })),
    activityEvents: activityRows.map((a) => ({
      dateISO: a.activityDate,
      hours: a.hours,
    })),
  });

  const takingIds = gradedTakings.map((t) => t.takingId);
  const assignmentIds = [...new Set(gradedTakings.map((t) => t.assignmentId))];

  const [gradeLineRows, questionRows] = await Promise.all([
    takingIds.length > 0
      ? db
          .select({
            takingId: gradeLines.takingId,
            pointsEarned: gradeLines.pointsEarned,
            updatedAt: gradeLines.updatedAt,
          })
          .from(gradeLines)
          .where(inArray(gradeLines.takingId, takingIds))
      : Promise.resolve([]),
    assignmentIds.length > 0
      ? db
          .select({
            assignmentId: questions.assignmentId,
            pointsPossible: questions.pointsPossible,
          })
          .from(questions)
          .where(inArray(questions.assignmentId, assignmentIds))
      : Promise.resolve([]),
  ]);

  const earnedByTaking = new Map<string, number>();
  const latestGradedDateByTaking = new Map<string, string>();
  for (const line of gradeLineRows) {
    earnedByTaking.set(
      line.takingId,
      (earnedByTaking.get(line.takingId) ?? 0) + line.pointsEarned,
    );
    const iso = formatISODate(line.updatedAt);
    const prev = latestGradedDateByTaking.get(line.takingId);
    if (!prev || iso > prev) {
      latestGradedDateByTaking.set(line.takingId, iso);
    }
  }

  const possibleByAssignment = new Map<string, number>();
  for (const q of questionRows) {
    possibleByAssignment.set(
      q.assignmentId,
      (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
    );
  }

  const studentNameById = new Map(students.map((s) => [s.id, s.name]));
  const trendRecords: GradeTrendRecord[] = [];
  for (const taking of gradedTakings) {
    const possible = possibleByAssignment.get(taking.assignmentId) ?? 0;
    const earned = earnedByTaking.get(taking.takingId);
    if (possible <= 0 || earned == null) continue;
    const dateISO =
      taking.completedDate ??
      latestGradedDateByTaking.get(taking.takingId) ??
      taking.lessonDueDate ??
      todayISO;
    trendRecords.push({
      studentId: taking.studentUserId,
      studentName: studentNameById.get(taking.studentUserId) ?? "Student",
      dateISO,
      pointsEarned: earned,
      pointsPossible: possible,
    });
  }

  const gradeTrend = buildGradeTrendSeries({
    todayISO,
    students: students.map((s) => ({ id: s.id, name: s.name })),
    records: trendRecords,
  });

  return { weeklyHours, gradeTrend };
}
