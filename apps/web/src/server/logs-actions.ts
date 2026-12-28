"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/auth/session";
import { db } from "@/db/client";
import {
  extracurricularLogs,
  fieldTrips,
  readingLogs,
  users,
} from "@/db/schema";
import { EXTRACURRICULAR_CATEGORIES } from "@/domain/records";
import { loadUserContext } from "@/server/auth-context";

async function resolveTargetStudentId(
  userId: string,
  requestedStudentId?: string | null,
): Promise<{ householdId: string; studentUserId: string } | null> {
  const user = await loadUserContext(userId);
  if (!user) return null;
  if (user.role === "student") {
    return { householdId: user.householdId, studentUserId: user.id };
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
  return { householdId: user.householdId, studentUserId: student.id };
}

function revalidateLogSurfaces() {
  revalidatePath("/logs");
  revalidatePath("/student/today");
  revalidatePath("/portfolio");
  revalidatePath("/planner");
  revalidatePath("/records");
}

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

const activitySchema = z.object({
  studentUserId: z.string().uuid().optional(),
  activity: z.string().trim().min(1, "Activity name is required").max(200),
  category: z.enum(EXTRACURRICULAR_CATEGORIES),
  activityDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hours: z.number().min(0).max(500),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function addExtracurricularAction(input: {
  studentUserId?: string;
  activity: string;
  category: (typeof EXTRACURRICULAR_CATEGORIES)[number];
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
    activityDate: parsed.data.activityDate,
    hours: parsed.data.hours,
    notes: parsed.data.notes?.trim() || null,
  });
  revalidateLogSurfaces();
  return { ok: true };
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
