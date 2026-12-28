"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { budgetItems, courses, schoolYears } from "@/db/schema";
import { BUDGET_CATEGORIES, BUDGET_STATUSES } from "@/domain/records";
import { householdIdForParent } from "@/server/auth-context";

const createSchema = z.object({
  title: z.string().trim().min(1, "Item title is required").max(200),
  vendor: z.string().trim().max(120).nullable().optional(),
  category: z.enum(BUDGET_CATEGORIES),
  amountDollars: z.number().min(0).max(100000),
  purchasedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  renewalDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  status: z.enum(BUDGET_STATUSES),
  courseId: z.string().uuid().nullable().optional(),
  schoolYearId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function createBudgetItemAction(input: {
  title: string;
  vendor?: string | null;
  category: (typeof BUDGET_CATEGORIES)[number];
  amountDollars: number;
  purchasedDate?: string | null;
  renewalDate?: string | null;
  status: (typeof BUDGET_STATUSES)[number];
  courseId?: string | null;
  schoolYearId?: string | null;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid budget entry",
    };
  }
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

  let courseId: string | null = null;
  if (parsed.data.courseId) {
    const [c] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(
        and(
          eq(courses.id, parsed.data.courseId),
          eq(courses.householdId, householdId),
        ),
      )
      .limit(1);
    courseId = c?.id ?? null;
  }

  let schoolYearId: string | null = null;
  if (parsed.data.schoolYearId) {
    const [y] = await db
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(
        and(
          eq(schoolYears.id, parsed.data.schoolYearId),
          eq(schoolYears.householdId, householdId),
        ),
      )
      .limit(1);
    schoolYearId = y?.id ?? null;
  }

  await db.insert(budgetItems).values({
    householdId,
    schoolYearId,
    courseId,
    title: parsed.data.title,
    vendor: parsed.data.vendor?.trim() || null,
    category: parsed.data.category,
    amountCents: Math.round(parsed.data.amountDollars * 100),
    purchasedDate: parsed.data.purchasedDate || null,
    renewalDate: parsed.data.renewalDate || null,
    status: parsed.data.status,
    notes: parsed.data.notes?.trim() || null,
  });

  revalidatePath("/budget");
  revalidatePath("/records");
  return { ok: true };
}

export async function deleteBudgetItemAction(id: string): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return;
  await db
    .delete(budgetItems)
    .where(
      and(
        eq(budgetItems.id, parsed.data),
        eq(budgetItems.householdId, householdId),
      ),
    );
  revalidatePath("/budget");
  revalidatePath("/records");
}
