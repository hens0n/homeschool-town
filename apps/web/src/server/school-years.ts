import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { schoolYears, users } from "@/db/schema";

export type SchoolYearItem = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

async function householdIdForParent(
  parentUserId: string,
): Promise<string | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;
  return parent.householdId;
}

export async function listSchoolYearsForParent(
  parentUserId: string,
): Promise<SchoolYearItem[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  return db
    .select({
      id: schoolYears.id,
      name: schoolYears.name,
      startDate: schoolYears.startDate,
      endDate: schoolYears.endDate,
      isActive: schoolYears.isActive,
    })
    .from(schoolYears)
    .where(eq(schoolYears.householdId, householdId))
    .orderBy(desc(schoolYears.isActive), desc(schoolYears.startDate));
}

export async function createSchoolYearForParent(
  parentUserId: string,
  input: {
    name: string;
    startDate: string;
    endDate: string;
    isActive?: boolean;
  },
): Promise<SchoolYearItem | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const name = input.name.trim();
  if (!name) throw new Error("School year name is required");
  if (input.endDate < input.startDate) {
    throw new Error("End date must be on or after start date");
  }

  const existing = await db
    .select({ id: schoolYears.id })
    .from(schoolYears)
    .where(eq(schoolYears.householdId, householdId));

  const shouldBeActive = input.isActive ?? existing.length === 0;
  if (shouldBeActive) {
    await db
      .update(schoolYears)
      .set({ isActive: false })
      .where(eq(schoolYears.householdId, householdId));
  }

  const [created] = await db
    .insert(schoolYears)
    .values({
      householdId,
      name,
      startDate: input.startDate,
      endDate: input.endDate,
      isActive: shouldBeActive,
    })
    .returning({
      id: schoolYears.id,
      name: schoolYears.name,
      startDate: schoolYears.startDate,
      endDate: schoolYears.endDate,
      isActive: schoolYears.isActive,
    });

  return created ?? null;
}

export async function setActiveSchoolYearForParent(
  parentUserId: string,
  schoolYearId: string,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const [target] = await db
    .select({ id: schoolYears.id })
    .from(schoolYears)
    .where(
      and(
        eq(schoolYears.id, schoolYearId),
        eq(schoolYears.householdId, householdId),
      ),
    )
    .limit(1);
  if (!target) return false;

  await db
    .update(schoolYears)
    .set({ isActive: false })
    .where(eq(schoolYears.householdId, householdId));

  await db
    .update(schoolYears)
    .set({ isActive: true })
    .where(eq(schoolYears.id, target.id));

  return true;
}

export async function deleteSchoolYearForParent(
  parentUserId: string,
  schoolYearId: string,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const deleted = await db
    .delete(schoolYears)
    .where(
      and(
        eq(schoolYears.id, schoolYearId),
        eq(schoolYears.householdId, householdId),
      ),
    )
    .returning({ id: schoolYears.id });

  return deleted.length > 0;
}
