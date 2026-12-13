"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import {
  createSchoolYearForParent,
  deleteSchoolYearForParent,
  setActiveSchoolYearForParent,
} from "@/server/school-years";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date (YYYY-MM-DD)");

const createSchoolYearSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  startDate: isoDate,
  endDate: isoDate,
  isActive: z.boolean().optional(),
});

export async function createSchoolYearAction(input: {
  name: string;
  startDate: string;
  endDate: string;
  isActive?: boolean;
}) {
  const session = await requireParent();
  const parsed = createSchoolYearSchema.parse(input);
  const created = await createSchoolYearForParent(session.userId, parsed);
  if (!created) throw new Error("Could not create school year");

  revalidatePath("/profile");
  revalidatePath("/courses");
  return created;
}

export async function setActiveSchoolYearAction(schoolYearId: string) {
  const session = await requireParent();
  const id = z.string().uuid().parse(schoolYearId);
  const ok = await setActiveSchoolYearForParent(session.userId, id);
  if (!ok) throw new Error("School year not found");

  revalidatePath("/profile");
  revalidatePath("/courses");
}

export async function deleteSchoolYearAction(schoolYearId: string) {
  const session = await requireParent();
  const id = z.string().uuid().parse(schoolYearId);
  const ok = await deleteSchoolYearForParent(session.userId, id);
  if (!ok) throw new Error("School year not found");

  revalidatePath("/profile");
  revalidatePath("/courses");
}
