"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { attendanceRecords, users } from "@/db/schema";
import { ATTENDANCE_STATUSES } from "@/domain/attendance";
import { householdIdForParent } from "@/server/auth-context";

const upsertSchema = z.object({
  studentUserId: z.string().uuid(),
  recordDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(ATTENDANCE_STATUSES),
  instructionalMinutes: z.number().int().min(0).max(1440),
  notes: z.string().trim().max(500).nullable().optional(),
});

export async function upsertAttendanceAction(input: {
  studentUserId: string;
  recordDate: string;
  status: (typeof ATTENDANCE_STATUSES)[number];
  instructionalMinutes: number;
  notes?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = upsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid attendance entry",
    };
  }

  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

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

  const notes = parsed.data.notes?.trim() ? parsed.data.notes.trim() : null;
  await db
    .insert(attendanceRecords)
    .values({
      householdId,
      studentUserId: student.id,
      recordDate: parsed.data.recordDate,
      status: parsed.data.status,
      instructionalMinutes: parsed.data.instructionalMinutes,
      notes,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [attendanceRecords.studentUserId, attendanceRecords.recordDate],
      set: {
        status: parsed.data.status,
        instructionalMinutes: parsed.data.instructionalMinutes,
        notes,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/attendance");
  revalidatePath("/records");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteAttendanceAction(
  recordId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(recordId);
  if (!parsed.success) return { ok: false, error: "Invalid record id" };

  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

  await db
    .delete(attendanceRecords)
    .where(
      and(
        eq(attendanceRecords.id, parsed.data),
        eq(attendanceRecords.householdId, householdId),
      ),
    );

  revalidatePath("/attendance");
  revalidatePath("/records");
  return { ok: true };
}
