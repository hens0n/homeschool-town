import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { budgetItems, courses, schoolYears } from "@/db/schema";
import { formatISODate } from "@/domain/calendar";
import {
  findUpcomingRenewals,
  summarizeBudgetItems,
} from "@/domain/records";
import { householdIdForParent } from "@/server/auth-context";

export async function getBudgetWorkspaceData(parentUserId: string) {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) {
    return {
      items: [],
      courses: [],
      schoolYears: [],
      summary: summarizeBudgetItems([]),
      upcomingRenewals: [],
    };
  }

  const [itemRows, courseRows, yearRows] = await Promise.all([
    db
      .select()
      .from(budgetItems)
      .where(eq(budgetItems.householdId, householdId))
      .orderBy(desc(budgetItems.purchasedDate), desc(budgetItems.createdAt)),
    db
      .select({
        id: courses.id,
        title: courses.title,
        productExpiresAt: courses.productExpiresAt,
      })
      .from(courses)
      .where(eq(courses.householdId, householdId)),
    db
      .select({ id: schoolYears.id, name: schoolYears.name })
      .from(schoolYears)
      .where(eq(schoolYears.householdId, householdId))
      .orderBy(desc(schoolYears.startDate)),
  ]);

  const courseById = new Map(courseRows.map((c) => [c.id, c.title]));
  const yearById = new Map(yearRows.map((y) => [y.id, y.name]));

  const items = itemRows.map((item) => ({
    ...item,
    courseTitle: item.courseId ? (courseById.get(item.courseId) ?? null) : null,
    schoolYearName: item.schoolYearId
      ? (yearById.get(item.schoolYearId) ?? null)
      : null,
  }));

  const combinedRenewals = [
    ...items
      .filter((i) => i.renewalDate != null)
      .map((i) => ({
        id: `budget-${i.id}`,
        title: i.title,
        source: "Budget" as const,
        renewalDate: i.renewalDate,
      })),
    ...courseRows
      .filter((c) => c.productExpiresAt != null)
      .map((c) => ({
        id: `course-${c.id}`,
        title: c.title,
        source: "Course License" as const,
        renewalDate: c.productExpiresAt,
      })),
  ];

  return {
    items,
    courses: courseRows,
    schoolYears: yearRows,
    summary: summarizeBudgetItems(items),
    upcomingRenewals: findUpcomingRenewals(
      combinedRenewals,
      formatISODate(new Date()),
      90,
    ),
  };
}
