"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { courses, portfolioSamples, schoolYears, users } from "@/db/schema";
import {
  isAllowedPortfolioMime,
  isSafeHttpUrl,
  MAX_PORTFOLIO_UPLOAD_BYTES,
  PORTFOLIO_CATEGORIES,
} from "@/domain/records";
import { householdIdForParent } from "@/server/auth-context";

const baseSchema = z.object({
  studentUserId: z.string().uuid(),
  schoolYearId: z.string().uuid().nullable().optional(),
  courseId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Title is required").max(200),
  category: z.enum(PORTFOLIO_CATEGORIES),
  sampleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().trim().max(1000).nullable().optional(),
  attachmentUrl: z.string().trim().max(500).nullable().optional(),
});

export async function createPortfolioSampleAction(
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = baseSchema.safeParse({
    studentUserId: String(formData.get("studentUserId") ?? ""),
    schoolYearId: String(formData.get("schoolYearId") ?? "").trim() || null,
    courseId: String(formData.get("courseId") ?? "").trim() || null,
    title: String(formData.get("title") ?? ""),
    category: String(formData.get("category") ?? "project"),
    sampleDate: String(formData.get("sampleDate") ?? ""),
    description: String(formData.get("description") ?? "").trim() || null,
    attachmentUrl: String(formData.get("attachmentUrl") ?? "").trim() || null,
  });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid work sample",
    };
  }

  if (
    parsed.data.attachmentUrl &&
    !isSafeHttpUrl(parsed.data.attachmentUrl)
  ) {
    return { ok: false, error: "Link must start with http:// or https://" };
  }

  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, parsed.data.studentUserId),
        eq(users.householdId, householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);
  if (!student) return { ok: false, error: "Student not found" };

  let verifiedCourseId: string | null = null;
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
    verifiedCourseId = c?.id ?? null;
  }

  let verifiedYearId: string | null = null;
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
    verifiedYearId = y?.id ?? null;
  }

  let attachmentName: string | null = null;
  let attachmentMimeType: string | null = null;
  let attachmentData: string | null = null;
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_PORTFOLIO_UPLOAD_BYTES) {
      return {
        ok: false,
        error: "Uploaded file must be 750 KB or smaller.",
      };
    }
    if (!isAllowedPortfolioMime(file.type)) {
      return {
        ok: false,
        error: "Only PNG, JPEG, WebP, PDF, or TXT files are allowed.",
      };
    }
    const buf = Buffer.from(await file.arrayBuffer());
    attachmentName = file.name.slice(0, 180);
    attachmentMimeType = file.type;
    attachmentData = buf.toString("base64");
  }

  await db.insert(portfolioSamples).values({
    householdId,
    studentUserId: student.id,
    schoolYearId: verifiedYearId,
    courseId: verifiedCourseId,
    title: parsed.data.title,
    category: parsed.data.category,
    sampleDate: parsed.data.sampleDate,
    description: parsed.data.description ?? null,
    attachmentUrl: parsed.data.attachmentUrl ?? null,
    attachmentName,
    attachmentMimeType,
    attachmentData,
  });

  revalidatePath("/portfolio");
  revalidatePath("/records");
  return { ok: true };
}

export async function deletePortfolioSampleAction(id: string): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return;
  await db
    .delete(portfolioSamples)
    .where(
      and(
        eq(portfolioSamples.id, parsed.data),
        eq(portfolioSamples.householdId, householdId),
      ),
    );
  revalidatePath("/portfolio");
  revalidatePath("/records");
}
