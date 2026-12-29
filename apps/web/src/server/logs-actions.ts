"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent, requireSession } from "@/auth/session";
import { db } from "@/db/client";
import {
  extracurricularLogs,
  fieldTrips,
  readingLogs,
  studentHonors,
  users,
} from "@/db/schema";
import { EXTRACURRICULAR_CATEGORIES } from "@/domain/records";
import { HONOR_LEVELS } from "@/domain/transcript-activities";
import { loadUserContext } from "@/server/auth-context";

async function resolveTargetStudentId(
  userId: string,
  requestedStudentId?: string | null,
): Promise<{ householdId: string; studentUserId: string; role: "parent" | "student" } | null> {
  const user = await loadUserContext(userId);
  if (!user) return null;
  if (user.role === "student") {
    return { householdId: user.householdId, studentUserId: user.id, role: "student" };
  }
  if (!requestedStudentId) return null;
  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, requestedStudentId),
        eq(users.householdId, user.householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);
  if (!student) return null;
  return { householdId: user.householdId, studentUserId: student.id, role: "parent" };
}

function revalidateLogSurfaces() {
  revalidatePath("/logs");
  revalidatePath("/student/today");
  revalidatePath("/portfolio");
  revalidatePath("/planner");
  revalidatePath("/profile/transcript");
  revalidatePath("/profile/transcript/service-log");
  revalidatePath("/records");
}

const optionalGradeSchema = z
  .number()
  .int()
  .min(8)
  .max(12)
  .nullable()
  .optional();

const readingSchema = z.object({
  studentUserId: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Book title is required").max(200),
  author: z.string().trim().max(160).nullable().optional(),
  pages: z.number().int().min(0).max(20000),
  minutesRead: z.number().int().min(0).max(200000),
  dateFinished: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function addReadingLogAction(input: {
  studentUserId?: string;
  title: string;
  author?: string | null;
  pages: number;
  minutesRead: number;
  dateFinished: string;
  rating?: number | null;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = readingSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid reading log entry",
    };
  }
  const target = await resolveTargetStudentId(
    session.userId,
    parsed.data.studentUserId,
  );
  if (!target) return { ok: false, error: "Student not found" };

  await db.insert(readingLogs).values({
    householdId: target.householdId,
    studentUserId: target.studentUserId,
    title: parsed.data.title,
    author: parsed.data.author?.trim() || null,
    pages: parsed.data.pages,
    minutesRead: parsed.data.minutesRead,
    dateFinished: parsed.data.dateFinished,
    rating: parsed.data.rating ?? null,
    notes: parsed.data.notes?.trim() || null,
  });

  revalidateLogSurfaces();
  return { ok: true };
}

export async function deleteReadingLogAction(id: string): Promise<void> {
  const session = await requireSession();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .delete(readingLogs)
    .where(
      user.role === "parent"
        ? and(
            eq(readingLogs.id, parsed.data),
            eq(readingLogs.householdId, user.householdId),
          )
        : and(
            eq(readingLogs.id, parsed.data),
            eq(readingLogs.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
}

const fieldTripSchema = z.object({
  studentUserId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Field trip title is required").max(200),
  location: z.string().trim().max(200).nullable().optional(),
  tripDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.number().min(0).max(240),
  subjectTag: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function addFieldTripAction(input: {
  studentUserId?: string | null;
  title: string;
  location?: string | null;
  tripDate: string;
  hours: number;
  subjectTag?: string | null;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = fieldTripSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid field trip",
    };
  }
  const user = await loadUserContext(session.userId);
  if (!user) return { ok: false, error: "Unauthorized" };

  let studentUserId: string | null = null;
  if (user.role === "student") {
    studentUserId = user.id;
  } else if (parsed.data.studentUserId) {
    const resolved = await resolveTargetStudentId(
      session.userId,
      parsed.data.studentUserId,
    );
    studentUserId = resolved?.studentUserId ?? null;
  }

  await db.insert(fieldTrips).values({
    householdId: user.householdId,
    studentUserId,
    title: parsed.data.title,
    location: parsed.data.location?.trim() || null,
    tripDate: parsed.data.tripDate,
    hours: parsed.data.hours,
    subjectTag: parsed.data.subjectTag?.trim() || null,
    notes: parsed.data.notes?.trim() || null,
  });
  revalidateLogSurfaces();
  return { ok: true };
}

export async function deleteFieldTripAction(id: string): Promise<void> {
  const session = await requireSession();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .delete(fieldTrips)
    .where(
      user.role === "parent"
        ? and(
            eq(fieldTrips.id, parsed.data),
            eq(fieldTrips.householdId, user.householdId),
          )
        : and(
            eq(fieldTrips.id, parsed.data),
            eq(fieldTrips.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
}

const activityFieldsSchema = {
  activity: z.string().trim().min(1, "Activity name is required").max(200),
  category: z.enum(EXTRACURRICULAR_CATEGORIES),
  organization: z.string().trim().max(200).nullable().optional(),
  positionRole: z.string().trim().max(120).nullable().optional(),
  gradeLevel: optionalGradeSchema,
  supervisorName: z.string().trim().max(140).nullable().optional(),
  supervisorContact: z.string().trim().max(160).nullable().optional(),
  verified: z.boolean().optional(),
  includeOnTranscript: z.boolean().optional(),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.number().min(0).max(500),
  notes: z.string().trim().max(500).nullable().optional(),
};

const activitySchema = z.object({
  studentUserId: z.string().uuid().optional(),
  ...activityFieldsSchema,
});

const updateActivitySchema = z.object({
  id: z.string().uuid(),
  ...activityFieldsSchema,
});

export async function addExtracurricularAction(input: {
  studentUserId?: string;
  activity: string;
  category: (typeof EXTRACURRICULAR_CATEGORIES)[number];
  organization?: string | null;
  positionRole?: string | null;
  gradeLevel?: number | null;
  supervisorName?: string | null;
  supervisorContact?: string | null;
  verified?: boolean;
  includeOnTranscript?: boolean;
  activityDate: string;
  hours: number;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = activitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid activity",
    };
  }
  const target = await resolveTargetStudentId(
    session.userId,
    parsed.data.studentUserId,
  );
  if (!target) return { ok: false, error: "Student not found" };

  await db.insert(extracurricularLogs).values({
    householdId: target.householdId,
    studentUserId: target.studentUserId,
    activity: parsed.data.activity,
    category: parsed.data.category,
    organization: parsed.data.organization?.trim() || null,
    positionRole: parsed.data.positionRole?.trim() || null,
    gradeLevel: parsed.data.gradeLevel ?? null,
    supervisorName: parsed.data.supervisorName?.trim() || null,
    supervisorContact: parsed.data.supervisorContact?.trim() || null,
    verified: target.role === "parent" ? Boolean(parsed.data.verified) : false,
    includeOnTranscript:
      target.role === "parent"
        ? (parsed.data.includeOnTranscript ?? true)
        : true,
    activityDate: parsed.data.activityDate,
    hours: parsed.data.hours,
    notes: parsed.data.notes?.trim() || null,
  });
  revalidateLogSurfaces();
  return { ok: true };
}

export async function updateExtracurricularAction(input: {
  id: string;
  activity: string;
  category: (typeof EXTRACURRICULAR_CATEGORIES)[number];
  organization?: string | null;
  positionRole?: string | null;
  gradeLevel?: number | null;
  supervisorName?: string | null;
  supervisorContact?: string | null;
  verified?: boolean;
  includeOnTranscript?: boolean;
  activityDate: string;
  hours: number;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = updateActivitySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid activity details",
    };
  }
  const user = await loadUserContext(session.userId);
  if (!user) return { ok: false, error: "Unauthorized" };

  const patch: Partial<typeof extracurricularLogs.$inferInsert> = {
    activity: parsed.data.activity,
    category: parsed.data.category,
    organization: parsed.data.organization?.trim() || null,
    positionRole: parsed.data.positionRole?.trim() || null,
    gradeLevel: parsed.data.gradeLevel ?? null,
    supervisorName: parsed.data.supervisorName?.trim() || null,
    supervisorContact: parsed.data.supervisorContact?.trim() || null,
    activityDate: parsed.data.activityDate,
    hours: parsed.data.hours,
    notes: parsed.data.notes?.trim() || null,
  };
  if (user.role === "parent") {
    if (parsed.data.verified !== undefined) patch.verified = parsed.data.verified;
    if (parsed.data.includeOnTranscript !== undefined) {
      patch.includeOnTranscript = parsed.data.includeOnTranscript;
    }
  }

  await db
    .update(extracurricularLogs)
    .set(patch)
    .where(
      user.role === "parent"
        ? and(
            eq(extracurricularLogs.id, parsed.data.id),
            eq(extracurricularLogs.householdId, user.householdId),
          )
        : and(
            eq(extracurricularLogs.id, parsed.data.id),
            eq(extracurricularLogs.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
  return { ok: true };
}

export async function toggleExtracurricularVerifiedAction(
  id: string,
  verified: boolean,
): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .update(extracurricularLogs)
    .set({ verified: Boolean(verified) })
    .where(
      and(
        eq(extracurricularLogs.id, parsed.data),
        eq(extracurricularLogs.householdId, user.householdId),
      ),
    );
  revalidateLogSurfaces();
}

export async function toggleExtracurricularTranscriptAction(
  id: string,
  includeOnTranscript: boolean,
): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .update(extracurricularLogs)
    .set({ includeOnTranscript: Boolean(includeOnTranscript) })
    .where(
      and(
        eq(extracurricularLogs.id, parsed.data),
        eq(extracurricularLogs.householdId, user.householdId),
      ),
    );
  revalidateLogSurfaces();
}

export async function deleteExtracurricularAction(id: string): Promise<void> {
  const session = await requireSession();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .delete(extracurricularLogs)
    .where(
      user.role === "parent"
        ? and(
            eq(extracurricularLogs.id, parsed.data),
            eq(extracurricularLogs.householdId, user.householdId),
          )
        : and(
            eq(extracurricularLogs.id, parsed.data),
            eq(extracurricularLogs.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
}

const honorFieldsSchema = {
  title: z.string().trim().min(1, "Award or honor title is required").max(200),
  organization: z.string().trim().max(200).nullable().optional(),
  level: z.enum(HONOR_LEVELS),
  awardDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  gradeLevel: optionalGradeSchema,
  notes: z.string().trim().max(500).nullable().optional(),
  includeOnTranscript: z.boolean().optional(),
};

const addHonorSchema = z.object({
  studentUserId: z.string().uuid().optional(),
  ...honorFieldsSchema,
});

const updateHonorSchema = z.object({
  id: z.string().uuid(),
  ...honorFieldsSchema,
});

export async function addStudentHonorAction(input: {
  studentUserId?: string;
  title: string;
  organization?: string | null;
  level: (typeof HONOR_LEVELS)[number];
  awardDate?: string | null;
  gradeLevel?: number | null;
  notes?: string | null;
  includeOnTranscript?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = addHonorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid honor entry",
    };
  }
  const target = await resolveTargetStudentId(
    session.userId,
    parsed.data.studentUserId,
  );
  if (!target) return { ok: false, error: "Student not found" };

  await db.insert(studentHonors).values({
    householdId: target.householdId,
    studentUserId: target.studentUserId,
    title: parsed.data.title,
    organization: parsed.data.organization?.trim() || null,
    level: parsed.data.level,
    awardDate: parsed.data.awardDate || null,
    gradeLevel: parsed.data.gradeLevel ?? null,
    notes: parsed.data.notes?.trim() || null,
    includeOnTranscript:
      target.role === "parent"
        ? (parsed.data.includeOnTranscript ?? true)
        : true,
  });
  revalidateLogSurfaces();
  return { ok: true };
}

export async function updateStudentHonorAction(input: {
  id: string;
  title: string;
  organization?: string | null;
  level: (typeof HONOR_LEVELS)[number];
  awardDate?: string | null;
  gradeLevel?: number | null;
  notes?: string | null;
  includeOnTranscript?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireSession();
  const parsed = updateHonorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid honor entry",
    };
  }
  const user = await loadUserContext(session.userId);
  if (!user) return { ok: false, error: "Unauthorized" };

  const patch: Partial<typeof studentHonors.$inferInsert> = {
    title: parsed.data.title,
    organization: parsed.data.organization?.trim() || null,
    level: parsed.data.level,
    awardDate: parsed.data.awardDate || null,
    gradeLevel: parsed.data.gradeLevel ?? null,
    notes: parsed.data.notes?.trim() || null,
  };
  if (user.role === "parent" && parsed.data.includeOnTranscript !== undefined) {
    patch.includeOnTranscript = parsed.data.includeOnTranscript;
  }

  await db
    .update(studentHonors)
    .set(patch)
    .where(
      user.role === "parent"
        ? and(
            eq(studentHonors.id, parsed.data.id),
            eq(studentHonors.householdId, user.householdId),
          )
        : and(
            eq(studentHonors.id, parsed.data.id),
            eq(studentHonors.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
  return { ok: true };
}

export async function toggleHonorTranscriptAction(
  id: string,
  includeOnTranscript: boolean,
): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .update(studentHonors)
    .set({ includeOnTranscript: Boolean(includeOnTranscript) })
    .where(
      and(
        eq(studentHonors.id, parsed.data),
        eq(studentHonors.householdId, user.householdId),
      ),
    );
  revalidateLogSurfaces();
}

export async function deleteStudentHonorAction(id: string): Promise<void> {
  const session = await requireSession();
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return;
  const user = await loadUserContext(session.userId);
  if (!user) return;
  await db
    .delete(studentHonors)
    .where(
      user.role === "parent"
        ? and(
            eq(studentHonors.id, parsed.data),
            eq(studentHonors.householdId, user.householdId),
          )
        : and(
            eq(studentHonors.id, parsed.data),
            eq(studentHonors.studentUserId, user.id),
          ),
    );
  revalidateLogSurfaces();
}
