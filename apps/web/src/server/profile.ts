import { cache } from "react";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  parseThemePreference,
  type ThemePreference,
} from "@/domain/themes";
import { hashPassword, verifyPassword } from "@/auth/password";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  calendarEvents,
  courseEnrollments,
  courses,
  gradeLines,
  households,
  lessons,
  noteTagLinks,
  noteTags,
  notes,
  questions,
  studentAnswers,
  users,
} from "@/db/schema";
import { partitionCoursesForStudentDeletion } from "@/domain/courses";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "parent" | "student";
  householdId: string;
  themePreference: ThemePreference;
};

export type HouseholdStudent = {
  id: string;
  name: string;
};

export type HouseholdStudentProfile = {
  id: string;
  name: string;
  email: string;
  coopCode: string | null;
  coopName: string | null;
  aheEnrolled: boolean;
  aheReviewRequestedAt: string | null;
};

export type HouseholdSummary = {
  id: string;
  name: string;
  accountNumber: string;
  schoolYearLabel: string | null;
  entitlementsSyncedAt: string | null;
  wizardCompletedAt: string | null;
};

export const getSessionUser = cache(
  async (userId: string): Promise<SessionUser | null> => {
    const [row] = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        householdId: users.householdId,
        themePreference: users.themePreference,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!row) return null;
    if (row.role !== "parent" && row.role !== "student") return null;
    return {
      ...row,
      themePreference: parseThemePreference(row.themePreference),
    };
  },
);

export const listHouseholdStudents = cache(
  async (parentUserId: string): Promise<HouseholdStudent[]> => {
    const parent = await getSessionUser(parentUserId);
    if (!parent || parent.role !== "parent") return [];

    return db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(
        and(eq(users.householdId, parent.householdId), eq(users.role, "student")),
      )
      .orderBy(asc(users.sortOrder), asc(users.name));
  },
);

/** Returns studentId if it belongs to the parent's household; else null. */
export async function resolveStudentFilter(
  parentUserId: string,
  studentId: string | null,
): Promise<string | null> {
  if (!studentId) return null;
  const students = await listHouseholdStudents(parentUserId);
  return students.some((s) => s.id === studentId) ? studentId : null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getHouseholdStudentProfile(
  parentUserId: string,
  studentId: string,
): Promise<HouseholdStudentProfile | null> {
  if (!UUID_RE.test(studentId)) return null;
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") return null;

  const [student] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      coopCode: users.coopCode,
      coopName: users.coopName,
      aheEnrolled: users.aheEnrolled,
      aheReviewRequestedAt: users.aheReviewRequestedAt,
    })
    .from(users)
    .where(
      and(
        eq(users.id, studentId),
        eq(users.householdId, parent.householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);

  if (!student) return null;
  return {
    ...student,
    aheReviewRequestedAt: student.aheReviewRequestedAt
      ? student.aheReviewRequestedAt.toISOString()
      : null,
  };
}

export async function getHouseholdSummary(
  householdId: string,
): Promise<HouseholdSummary | null> {
  const [row] = await db
    .select({
      id: households.id,
      name: households.name,
      accountNumber: households.accountNumber,
      schoolYearLabel: households.schoolYearLabel,
      entitlementsSyncedAt: households.entitlementsSyncedAt,
      wizardCompletedAt: households.wizardCompletedAt,
    })
    .from(households)
    .where(eq(households.id, householdId))
    .limit(1);

  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    accountNumber: row.accountNumber,
    schoolYearLabel: row.schoolYearLabel,
    entitlementsSyncedAt: row.entitlementsSyncedAt
      ? row.entitlementsSyncedAt.toISOString()
      : null,
    wizardCompletedAt: row.wizardCompletedAt
      ? row.wizardCompletedAt.toISOString()
      : null,
  };
}

export async function updateOwnProfile(
  userId: string,
  input: { name: string; email: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { ok: false, error: "Name is required" };
  if (!email) return { ok: false, error: "Email is required" };

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing && existing.id !== userId) {
    return { ok: false, error: "An account with that email already exists" };
  }

  await db.update(users).set({ name, email }).where(eq(users.id, userId));
  return { ok: true };
}

export async function syncHouseholdEntitlements(
  parentUserId: string,
): Promise<{ ok: true; syncedAt: string } | { ok: false; error: string }> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") {
    return { ok: false, error: "Unauthorized" };
  }

  const now = new Date();
  await db
    .update(households)
    .set({ entitlementsSyncedAt: now })
    .where(eq(households.id, parent.householdId));

  return { ok: true, syncedAt: now.toISOString() };
}

export async function connectStudentCoop(
  parentUserId: string,
  studentId: string,
  rawCode: string,
): Promise<{ ok: true; coopName: string } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false, error: "Enter a school or co-op code" };

  const coopName = `Co-op Portal (${code})`;
  await db
    .update(users)
    .set({ coopCode: code, coopName })
    .where(eq(users.id, student.id));

  return { ok: true, coopName };
}

export async function disconnectStudentCoop(
  parentUserId: string,
  studentId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  await db
    .update(users)
    .set({ coopCode: null, coopName: null })
    .where(eq(users.id, student.id));

  return { ok: true };
}

export async function updateStudentAheStatus(
  parentUserId: string,
  studentId: string,
  enrolled: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  await db
    .update(users)
    .set({ aheEnrolled: enrolled })
    .where(eq(users.id, student.id));

  return { ok: true };
}

export async function requestStudentAheReview(
  parentUserId: string,
  studentId: string,
): Promise<{ ok: true; requestedAt: string } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  const now = new Date();
  await db
    .update(users)
    .set({ aheEnrolled: true, aheReviewRequestedAt: now })
    .where(eq(users.id, student.id));

  return { ok: true, requestedAt: now.toISOString() };
}

export async function reorderHouseholdStudents(
  parentUserId: string,
  orderedIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") {
    return { ok: false, error: "Unauthorized" };
  }

  const students = await listHouseholdStudents(parentUserId);
  const validIds = new Set(students.map((s) => s.id));
  const filtered = orderedIds.filter((id) => validIds.has(id));
  for (const s of students) {
    if (!filtered.includes(s.id)) filtered.push(s.id);
  }

  for (let i = 0; i < filtered.length; i += 1) {
    await db
      .update(users)
      .set({ sortOrder: i })
      .where(
        and(eq(users.id, filtered[i]), eq(users.householdId, parent.householdId)),
      );
  }

  return { ok: true };
}

export async function resetPasswordForUser(
  userId: string,
  input: { currentPassword: string; newPassword: string },
): Promise<{ ok: true; sessionVersion: number } | { ok: false; error: string }> {
  const [row] = await db
    .select({ id: users.id, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!row) {
    return { ok: false, error: "User not found" };
  }

  const valid = await verifyPassword(input.currentPassword, row.passwordHash);
  if (!valid) {
    return { ok: false, error: "Current password is incorrect" };
  }

  const nextHash = await hashPassword(input.newPassword);
  const [updated] = await db
    .update(users)
    .set({
      passwordHash: nextHash,
      sessionVersion: sql`${users.sessionVersion} + 1`,
    })
    .where(eq(users.id, row.id))
    .returning({ sessionVersion: users.sessionVersion });

  return { ok: true, sessionVersion: updated.sessionVersion };
}

export async function addStudentForParent(
  parentUserId: string,
  input: { name: string; email: string; password: string },
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const parent = await getSessionUser(parentUserId);
  if (!parent || parent.role !== "parent") {
    return { ok: false, error: "Unauthorized" };
  }

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { ok: false, error: "Name is required" };
  if (!email) return { ok: false, error: "Email is required" };

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return {
      ok: false,
      error: "An account with this email already exists",
    };
  }

  const passwordHash = await hashPassword(input.password);
  const [created] = await db
    .insert(users)
    .values({
      householdId: parent.householdId,
      role: "student",
      name,
      email,
      passwordHash,
      canGrade: false,
    })
    .returning({ id: users.id });

  return { ok: true, id: created.id };
}

export async function updateStudentProfileForParent(
  parentUserId: string,
  studentId: string,
  input: { name: string; email: string; newPassword?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { ok: false, error: "Name is required" };
  if (!email) return { ok: false, error: "Email is required" };

  if (email !== student.email.toLowerCase()) {
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing && existing.id !== student.id) {
      return {
        ok: false,
        error: "An account with this email already exists",
      };
    }
  }

  const nextValues: {
    name: string;
    email: string;
    passwordHash?: string;
    sessionVersion?: ReturnType<typeof sql<number>>;
  } = {
    name,
    email,
  };
  if (input.newPassword && input.newPassword.length > 0) {
    nextValues.passwordHash = await hashPassword(input.newPassword);
    nextValues.sessionVersion = sql`${users.sessionVersion} + 1`;
  }

  await db.update(users).set(nextValues).where(eq(users.id, student.id));
  return { ok: true };
}

export async function deleteStudentForParent(
  parentUserId: string,
  studentId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const student = await getHouseholdStudentProfile(parentUserId, studentId);
  if (!student) return { ok: false, error: "Student not found" };

  await db.transaction(async (tx) => {
    const studentCourses = await tx
      .select({ id: courses.id })
      .from(courses)
      .where(eq(courses.studentUserId, student.id));
    const legacyCourseIds = studentCourses.map((c) => c.id);

    let courseIds: string[] = [];
    if (legacyCourseIds.length > 0) {
      const enrollmentRows = await tx
        .select({
          courseId: courseEnrollments.courseId,
          studentUserId: courseEnrollments.studentUserId,
        })
        .from(courseEnrollments)
        .where(inArray(courseEnrollments.courseId, legacyCourseIds));

      const enrolledByCourse = new Map<string, string[]>();
      for (const row of enrollmentRows) {
        const list = enrolledByCourse.get(row.courseId) ?? [];
        list.push(row.studentUserId);
        enrolledByCourse.set(row.courseId, list);
      }

      const partitioned = partitionCoursesForStudentDeletion(
        legacyCourseIds.map((id) => ({
          id,
          enrollmentStudentIds: enrolledByCourse.get(id) ?? [],
        })),
        student.id,
      );
      courseIds = partitioned.deleteCourseIds;

      if (partitioned.clearLegacyStudentCourseIds.length > 0) {
        await tx
          .update(courses)
          .set({ studentUserId: null })
          .where(inArray(courses.id, partitioned.clearLegacyStudentCourseIds));
      }
    }

    if (courseIds.length > 0) {
      const courseAssignments = await tx
        .select({ id: assignments.id })
        .from(assignments)
        .where(inArray(assignments.courseId, courseIds));
      const assignmentIds = courseAssignments.map((a) => a.id);

      if (assignmentIds.length > 0) {
        const takings = await tx
          .select({ id: assignmentTakings.id })
          .from(assignmentTakings)
          .where(inArray(assignmentTakings.assignmentId, assignmentIds));
        const takingIds = takings.map((t) => t.id);

        if (takingIds.length > 0) {
          await tx
            .delete(gradeLines)
            .where(inArray(gradeLines.takingId, takingIds));
          await tx
            .delete(studentAnswers)
            .where(inArray(studentAnswers.takingId, takingIds));
          await tx
            .delete(assignmentTakings)
            .where(inArray(assignmentTakings.id, takingIds));
        }
        await tx
          .delete(questions)
          .where(inArray(questions.assignmentId, assignmentIds));
        await tx
          .delete(assignments)
          .where(inArray(assignments.id, assignmentIds));
      }

      await tx.delete(notes).where(inArray(notes.courseId, courseIds));
      await tx.delete(lessons).where(inArray(lessons.courseId, courseIds));
      await tx.delete(courses).where(inArray(courses.id, courseIds));
    }

    const remainingTakings = await tx
      .select({ id: assignmentTakings.id })
      .from(assignmentTakings)
      .where(eq(assignmentTakings.studentUserId, student.id));
    if (remainingTakings.length > 0) {
      const ids = remainingTakings.map((t) => t.id);
      await tx.delete(gradeLines).where(inArray(gradeLines.takingId, ids));
      await tx
        .delete(studentAnswers)
        .where(inArray(studentAnswers.takingId, ids));
      await tx
        .delete(assignmentTakings)
        .where(inArray(assignmentTakings.id, ids));
    }

    const authoredNotes = await tx
      .select({ id: notes.id })
      .from(notes)
      .where(eq(notes.authorUserId, student.id));
    if (authoredNotes.length > 0) {
      const nIds = authoredNotes.map((n) => n.id);
      await tx.delete(noteTagLinks).where(inArray(noteTagLinks.noteId, nIds));
      await tx.delete(notes).where(inArray(notes.id, nIds));
    }
    await tx.delete(noteTags).where(eq(noteTags.authorUserId, student.id));
    await tx
      .delete(calendarEvents)
      .where(eq(calendarEvents.studentUserId, student.id));

    await tx.delete(users).where(eq(users.id, student.id));
  });
  return { ok: true };
}
