import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { courses, reportPeriods } from "@/db/schema";
import {
  DEFAULT_REPORT_PERIODS,
  type ReportPeriodDto,
} from "@/domain/gradebook";
import { getSessionUser } from "@/server/profile";

export async function listReportPeriodsForCourse(
  parentUserId: string,
  courseId: string,
): Promise<ReportPeriodDto[]> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") return DEFAULT_REPORT_PERIODS;

  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(eq(courses.id, courseId), eq(courses.householdId, parent.householdId)),
    )
    .limit(1);
  if (!course) return DEFAULT_REPORT_PERIODS;

  const rows = await db
    .select({
      id: reportPeriods.id,
      name: reportPeriods.name,
      startDate: reportPeriods.startDate,
      endDate: reportPeriods.endDate,
    })
    .from(reportPeriods)
    .where(eq(reportPeriods.courseId, course.id))
    .orderBy(asc(reportPeriods.sortOrder), asc(reportPeriods.startDate));

  const custom: ReportPeriodDto[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    startDate: row.startDate,
    endDate: row.endDate,
    isDefault: false,
  }));

  return [...DEFAULT_REPORT_PERIODS, ...custom];
}

export async function createReportPeriodForCourse(
  parentUserId: string,
  courseId: string,
  input: { name: string; startDate: string; endDate: string },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") {
    return { ok: false, error: "Unauthorized" };
  }

  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(eq(courses.id, courseId), eq(courses.householdId, parent.householdId)),
    )
    .limit(1);
  if (!course) return { ok: false, error: "Course not found" };

  if (input.startDate > input.endDate) {
    return { ok: false, error: "End date must be on or after start date" };
  }

  const [created] = await db
    .insert(reportPeriods)
    .values({
      courseId: course.id,
      name: input.name.trim(),
      startDate: input.startDate,
      endDate: input.endDate,
      sortOrder: Date.now(),
    })
    .returning({ id: reportPeriods.id });

  return { ok: true, id: created!.id };
}

export async function deleteReportPeriodForCourse(
  parentUserId: string,
  courseId: string,
  periodId: string,
): Promise<boolean> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") return false;

  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(
      and(eq(courses.id, courseId), eq(courses.householdId, parent.householdId)),
    )
    .limit(1);
  if (!course) return false;

  await db
    .delete(reportPeriods)
    .where(
      and(
        eq(reportPeriods.id, periodId),
        eq(reportPeriods.courseId, course.id),
      ),
    );
  return true;
}
