"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import {
  externalCourseRecords,
  externalReviewers,
  standardizedTests,
  users,
} from "@/db/schema";
import {
  isHonorsLevel,
  isSubjectAreaKey,
} from "@/domain/high-school-planner";
import {
  EXTERNAL_RECORD_TYPES,
  REVIEWER_ROLE_TYPES,
  REVIEWER_STATUSES,
  examTypeMeta,
  isExamTypeKey,
  type TestSectionScore,
} from "@/domain/standardized-tests";
import { householdIdForParent } from "@/server/auth-context";

export type StandardizedTestActionResult =
  | { ok: true }
  | { ok: false; error: string };

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date (YYYY-MM-DD) is required");

const optionalIsoDateSchema = z
  .union([isoDateSchema, z.literal("")])
  .nullable()
  .optional();

const examTypeSchema = z.string().refine(isExamTypeKey, "Invalid exam type");

const externalRecordTypeSchema = z
  .string()
  .refine(
    (v) => EXTERNAL_RECORD_TYPES.some((t) => t.key === v),
    "Invalid record type",
  );

const subjectAreaSchema = z
  .string()
  .refine(isSubjectAreaKey, "Invalid subject area");

const honorsLevelSchema = z
  .string()
  .refine(isHonorsLevel, "Invalid honors level");

const reviewerRoleTypeSchema = z
  .string()
  .refine(
    (v) => REVIEWER_ROLE_TYPES.some((r) => r.key === v),
    "Invalid reviewer role",
  );

const reviewerStatusSchema = z
  .string()
  .refine(
    (v) => REVIEWER_STATUSES.some((s) => s.key === v),
    "Invalid reviewer status",
  );

const testSectionSchema = z.object({
  name: z.string().trim().min(1, "Section name is required").max(80),
  score: z.number().finite().min(0).max(10000),
  maxScore: z.number().finite().positive("Section max score must be positive").max(10000),
});

function revalidateTestHubSurfaces() {
  revalidatePath("/planner/tests");
  revalidatePath("/planner");
  revalidatePath("/profile/transcript");
}

async function resolveParentHouseholdId(): Promise<string | null> {
  const session = await requireParent();
  return householdIdForParent(session.userId);
}

async function studentBelongsToHousehold(
  householdId: string,
  studentUserId: string,
): Promise<boolean> {
  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, studentUserId),
        eq(users.householdId, householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);
  return Boolean(student);
}

const createStandardizedTestSchema = z.object({
  studentUserId: z.string().uuid("Valid student is required"),
  examType: examTypeSchema,
  label: z.string().trim().min(1, "Test label is required").max(160),
  testDate: isoDateSchema,
  compositeScore: z.number().finite().min(0).max(10000).nullable().optional(),
  maxScore: z
    .number()
    .finite()
    .positive("Max score must be greater than 0")
    .max(10000)
    .optional(),
  targetScore: z.number().finite().positive().max(10000).nullable().optional(),
  percentile: z.number().int().min(1).max(99).nullable().optional(),
  sections: z.array(testSectionSchema).max(20).optional(),
  includeOnTranscript: z.boolean().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateStandardizedTestInput = {
  studentUserId: string;
  examType: string;
  label: string;
  testDate: string;
  compositeScore?: number | null;
  maxScore?: number;
  targetScore?: number | null;
  percentile?: number | null;
  sections?: TestSectionScore[];
  includeOnTranscript?: boolean;
  notes?: string | null;
};

export async function createStandardizedTestAction(
  input: CreateStandardizedTestInput,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = createStandardizedTestSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid test record",
    };
  }

  const maxScore =
    parsed.data.maxScore ?? examTypeMeta(parsed.data.examType).defaultMax;
  if (
    parsed.data.compositeScore != null &&
    parsed.data.compositeScore > maxScore
  ) {
    return { ok: false, error: "Composite score cannot exceed max score" };
  }

  const inHousehold = await studentBelongsToHousehold(
    householdId,
    parsed.data.studentUserId,
  );
  if (!inHousehold) return { ok: false, error: "Student not found" };

  await db.insert(standardizedTests).values({
    householdId,
    studentUserId: parsed.data.studentUserId,
    examType: parsed.data.examType,
    label: parsed.data.label,
    testDate: parsed.data.testDate,
    compositeScore: parsed.data.compositeScore ?? null,
    maxScore,
    targetScore: parsed.data.targetScore ?? null,
    percentile: parsed.data.percentile ?? null,
    sectionsJson: JSON.stringify(parsed.data.sections ?? []),
    includeOnTranscript: parsed.data.includeOnTranscript ?? true,
    notes: parsed.data.notes?.trim() || null,
  });

  revalidateTestHubSurfaces();
  return { ok: true };
}

const toggleTranscriptSchema = z.object({
  id: z.string().uuid("Invalid record ID"),
  includeOnTranscript: z.boolean(),
});

export async function toggleStandardizedTestTranscriptAction(
  id: string,
  includeOnTranscript: boolean,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = toggleTranscriptSchema.safeParse({ id, includeOnTranscript });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const [updated] = await db
    .update(standardizedTests)
    .set({ includeOnTranscript: parsed.data.includeOnTranscript })
    .where(
      and(
        eq(standardizedTests.id, parsed.data.id),
        eq(standardizedTests.householdId, householdId),
      ),
    )
    .returning({ id: standardizedTests.id });

  if (!updated) return { ok: false, error: "Test record not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}

export async function deleteStandardizedTestAction(
  id: string,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = z.string().uuid("Invalid record ID").safeParse(id);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid record ID",
    };
  }

  const [deleted] = await db
    .delete(standardizedTests)
    .where(
      and(
        eq(standardizedTests.id, parsed.data),
        eq(standardizedTests.householdId, householdId),
      ),
    )
    .returning({ id: standardizedTests.id });

  if (!deleted) return { ok: false, error: "Test record not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}

const createExternalCourseSchema = z.object({
  studentUserId: z.string().uuid("Valid student is required"),
  courseTitle: z.string().trim().min(1, "Course title is required").max(200),
  providerName: z.string().trim().min(1, "Provider name is required").max(200),
  recordType: externalRecordTypeSchema,
  subjectArea: subjectAreaSchema,
  gradeLevel: z.number().int().min(1).max(12).nullable().optional(),
  credits: z.number().finite().min(0).max(10),
  honorsLevel: honorsLevelSchema.optional(),
  gradeDisplay: z.string().trim().min(1, "Grade is required").max(20),
  gpaPoints: z.number().finite().min(0).max(5).nullable().optional(),
  includeOnTranscript: z.boolean().optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateExternalCourseInput = {
  studentUserId: string;
  courseTitle: string;
  providerName: string;
  recordType: string;
  subjectArea: string;
  gradeLevel?: number | null;
  credits: number;
  honorsLevel?: string;
  gradeDisplay: string;
  gpaPoints?: number | null;
  includeOnTranscript?: boolean;
  notes?: string | null;
};

export async function createExternalCourseAction(
  input: CreateExternalCourseInput,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = createExternalCourseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid external course",
    };
  }

  const inHousehold = await studentBelongsToHousehold(
    householdId,
    parsed.data.studentUserId,
  );
  if (!inHousehold) return { ok: false, error: "Student not found" };

  await db.insert(externalCourseRecords).values({
    householdId,
    studentUserId: parsed.data.studentUserId,
    courseTitle: parsed.data.courseTitle,
    providerName: parsed.data.providerName,
    recordType: parsed.data.recordType,
    subjectArea: parsed.data.subjectArea,
    gradeLevel: parsed.data.gradeLevel ?? null,
    credits: parsed.data.credits,
    honorsLevel: parsed.data.honorsLevel ?? "standard",
    gradeDisplay: parsed.data.gradeDisplay,
    gpaPoints: parsed.data.gpaPoints ?? null,
    includeOnTranscript: parsed.data.includeOnTranscript ?? true,
    notes: parsed.data.notes?.trim() || null,
  });

  revalidateTestHubSurfaces();
  return { ok: true };
}

export async function toggleExternalCourseTranscriptAction(
  id: string,
  includeOnTranscript: boolean,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = toggleTranscriptSchema.safeParse({ id, includeOnTranscript });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const [updated] = await db
    .update(externalCourseRecords)
    .set({ includeOnTranscript: parsed.data.includeOnTranscript })
    .where(
      and(
        eq(externalCourseRecords.id, parsed.data.id),
        eq(externalCourseRecords.householdId, householdId),
      ),
    )
    .returning({ id: externalCourseRecords.id });

  if (!updated) return { ok: false, error: "External course record not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}

export async function deleteExternalCourseAction(
  id: string,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = z.string().uuid("Invalid record ID").safeParse(id);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid record ID",
    };
  }

  const [deleted] = await db
    .delete(externalCourseRecords)
    .where(
      and(
        eq(externalCourseRecords.id, parsed.data),
        eq(externalCourseRecords.householdId, householdId),
      ),
    )
    .returning({ id: externalCourseRecords.id });

  if (!deleted) return { ok: false, error: "External course record not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}

const createExternalReviewerSchema = z.object({
  studentUserId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "Reviewer name is required").max(160),
  email: z
    .union([
      z.string().trim().email("Enter a valid email address").max(200),
      z.literal(""),
    ])
    .nullable()
    .optional(),
  roleType: reviewerRoleTypeSchema,
  accessLevel: z.string().trim().min(1).max(40).optional(),
  courseOrScope: z
    .string()
    .trim()
    .min(1, "Course or scope is required")
    .max(200),
  reviewDate: optionalIsoDateSchema,
  status: reviewerStatusSchema.optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export type CreateExternalReviewerInput = {
  studentUserId?: string | null;
  name: string;
  email?: string | null;
  roleType: string;
  accessLevel?: string;
  courseOrScope: string;
  reviewDate?: string | null;
  status?: string;
  notes?: string | null;
};

export async function createExternalReviewerAction(
  input: CreateExternalReviewerInput,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = createExternalReviewerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reviewer details",
    };
  }

  let studentUserId: string | null = null;
  if (parsed.data.studentUserId) {
    const inHousehold = await studentBelongsToHousehold(
      householdId,
      parsed.data.studentUserId,
    );
    if (!inHousehold) return { ok: false, error: "Student not found" };
    studentUserId = parsed.data.studentUserId;
  }

  await db.insert(externalReviewers).values({
    householdId,
    studentUserId,
    name: parsed.data.name,
    email: parsed.data.email?.trim() || null,
    roleType: parsed.data.roleType,
    accessLevel: parsed.data.accessLevel ?? "read_only",
    courseOrScope: parsed.data.courseOrScope,
    reviewDate: parsed.data.reviewDate || null,
    status: parsed.data.status ?? "invited",
    notes: parsed.data.notes?.trim() || null,
  });

  revalidateTestHubSurfaces();
  return { ok: true };
}

const updateReviewerStatusSchema = z.object({
  id: z.string().uuid("Invalid reviewer ID"),
  status: reviewerStatusSchema,
});

export async function updateExternalReviewerStatusAction(
  id: string,
  status: string,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = updateReviewerStatusSchema.safeParse({ id, status });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reviewer status",
    };
  }

  const [updated] = await db
    .update(externalReviewers)
    .set({ status: parsed.data.status })
    .where(
      and(
        eq(externalReviewers.id, parsed.data.id),
        eq(externalReviewers.householdId, householdId),
      ),
    )
    .returning({ id: externalReviewers.id });

  if (!updated) return { ok: false, error: "Reviewer not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}

export async function deleteExternalReviewerAction(
  id: string,
): Promise<StandardizedTestActionResult> {
  const householdId = await resolveParentHouseholdId();
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const parsed = z.string().uuid("Invalid reviewer ID").safeParse(id);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reviewer ID",
    };
  }

  const [deleted] = await db
    .delete(externalReviewers)
    .where(
      and(
        eq(externalReviewers.id, parsed.data),
        eq(externalReviewers.householdId, householdId),
      ),
    )
    .returning({ id: externalReviewers.id });

  if (!deleted) return { ok: false, error: "Reviewer not found" };
  revalidateTestHubSurfaces();
  return { ok: true };
}
