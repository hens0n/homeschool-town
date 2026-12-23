"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readSession, requireParent } from "@/auth/session";
import {
  MIN_PASSWORD_LENGTH,
  validatePasswordReset,
} from "@/domain/password-reset";
import {
  addStudentForParent,
  connectStudentCoop,
  deleteStudentForParent,
  disconnectStudentCoop,
  getHouseholdStudentProfile,
  reorderHouseholdStudents,
  requestStudentAheReview,
  resetPasswordForUser,
  syncHouseholdEntitlements,
  updateOwnProfile,
  updateStudentAheStatus,
  updateStudentProfileForParent,
} from "@/server/profile";
import { upsertUserSettings } from "@/server/settings";
import {
  parseAssessmentPasswordMode,
  parseColorTheme,
  parseFontSize,
} from "@/domain/settings";

export type ResetPasswordResult = { ok: true } | { ok: false; error: string };

export async function resetPasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<ResetPasswordResult> {
  const session = await readSession();
  if (!session) {
    redirect("/auth");
  }

  const validation = validatePasswordReset(input);
  if (!validation.ok) {
    return validation;
  }

  return resetPasswordForUser(session.userId, {
    currentPassword: input.currentPassword,
    newPassword: input.newPassword,
  });
}

const addStudentSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").max(200),
  password: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    ),
});

export type AddStudentResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

export async function addStudentAction(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AddStudentResult> {
  const session = await requireParent();
  const parsed = addStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid student details",
    };
  }

  const result = await addStudentForParent(session.userId, parsed.data);
  if (result.ok) {
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/courses");
    revalidatePath("/assignments");
    revalidatePath("/gradebook");
    revalidatePath("/calendar");
    revalidatePath("/reports");
    revalidatePath("/alerts");
  }
  return result;
}

const updateStudentSchema = z.object({
  studentId: z.string().uuid(),
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").max(200),
  newPassword: z
    .string()
    .refine(
      (val) => val.length === 0 || val.length >= MIN_PASSWORD_LENGTH,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    ),
});

export async function updateStudentProfileAction(input: {
  studentId: string;
  name: string;
  email: string;
  newPassword: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = updateStudentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid student details",
    };
  }

  const result = await updateStudentProfileForParent(
    session.userId,
    parsed.data.studentId,
    {
      name: parsed.data.name,
      email: parsed.data.email,
      newPassword: parsed.data.newPassword || undefined,
    },
  );
  if (result.ok) {
    revalidatePath(`/profile/student/${parsed.data.studentId}`);
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/courses");
    revalidatePath("/gradebook");
    revalidatePath("/calendar");
  }
  return result;
}

const profileCustomizationsSchema = z.object({
  fontSize: z.string().max(32),
  colorTheme: z.string().max(64),
  timeTracking: z.boolean(),
  assessmentPasswordMode: z.string().max(32).optional(),
  assessmentPassword: z.string().max(200).optional(),
  clearAssessmentPassword: z.boolean().optional(),
});

export async function updateProfileCustomizationsAction(input: {
  fontSize: string;
  colorTheme: string;
  timeTracking: boolean;
  assessmentPasswordMode?: string;
  assessmentPassword?: string;
  clearAssessmentPassword?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const parsed = profileCustomizationsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customization settings",
    };
  }

  const patch: Parameters<typeof upsertUserSettings>[1] = {
    fontSize: parseFontSize(parsed.data.fontSize),
    colorTheme: parseColorTheme(parsed.data.colorTheme),
    timeTracking: parsed.data.timeTracking,
  };

  if (session.role === "parent") {
    if (parsed.data.assessmentPasswordMode !== undefined) {
      patch.assessmentPasswordMode = parseAssessmentPasswordMode(
        parsed.data.assessmentPasswordMode,
      );
    }
    if (parsed.data.clearAssessmentPassword) {
      patch.assessmentPassword = null;
    } else if (
      parsed.data.assessmentPassword !== undefined &&
      parsed.data.assessmentPassword.trim().length > 0
    ) {
      patch.assessmentPassword = parsed.data.assessmentPassword.trim();
    }
  }

  await upsertUserSettings(session.userId, patch);
  revalidatePath("/", "layout");
  revalidatePath("/profile");
  return { ok: true };
}

const studentCustomizationsSchema = z.object({
  studentId: z.string().uuid(),
  lateLessonsAlert: z.boolean(),
  upcomingAssessmentsAlert: z.boolean(),
  allowImmediateReview: z.boolean(),
  enableAllReviewByParent: z.boolean(),
  allowSeeGrades: z.boolean(),
  workAhead: z.boolean(),
  showTimer: z.boolean(),
  assessmentPassword: z.string().max(200).optional(),
  clearAssessmentPassword: z.boolean().optional(),
});

export async function updateStudentCustomizationsAction(input: {
  studentId: string;
  lateLessonsAlert: boolean;
  upcomingAssessmentsAlert: boolean;
  allowImmediateReview: boolean;
  enableAllReviewByParent: boolean;
  allowSeeGrades: boolean;
  workAhead: boolean;
  showTimer: boolean;
  assessmentPassword?: string;
  clearAssessmentPassword?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = studentCustomizationsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid student settings",
    };
  }

  const student = await getHouseholdStudentProfile(
    session.userId,
    parsed.data.studentId,
  );
  if (!student) return { ok: false, error: "Student not found" };

  const patch: Parameters<typeof upsertUserSettings>[1] = {
    lateLessonsAlert: parsed.data.lateLessonsAlert,
    upcomingAssessmentsAlert: parsed.data.upcomingAssessmentsAlert,
    allowImmediateReview: parsed.data.allowImmediateReview,
    enableAllReviewByParent: parsed.data.enableAllReviewByParent,
    allowSeeGrades: parsed.data.allowSeeGrades,
    workAhead: parsed.data.workAhead,
    showTimer: parsed.data.showTimer,
  };
  if (parsed.data.clearAssessmentPassword) {
    patch.assessmentPassword = null;
  } else if (
    parsed.data.assessmentPassword !== undefined &&
    parsed.data.assessmentPassword.trim().length > 0
  ) {
    patch.assessmentPassword = parsed.data.assessmentPassword.trim();
  }

  await upsertUserSettings(student.id, patch);
  revalidatePath(`/profile/student/${student.id}`);
  revalidatePath("/student/assignments");
  return { ok: true };
}

export async function deleteStudentAction(
  studentId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await deleteStudentForParent(session.userId, studentId);
  if (!result.ok) return result;

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/courses");
  revalidatePath("/assignments");
  revalidatePath("/gradebook");
  revalidatePath("/calendar");
  revalidatePath("/reports");
  revalidatePath("/alerts");
  return { ok: true };
}

const ownProfileSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").max(200),
});

export async function updateOwnProfileAction(input: {
  name: string;
  email: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const parsed = ownProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid profile details",
    };
  }

  const result = await updateOwnProfile(session.userId, parsed.data);
  if (result.ok) {
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/student/dashboard");
  }
  return result;
}

export async function syncEntitlementsAction(): Promise<
  { ok: true; syncedAt: string } | { ok: false; error: string }
> {
  const session = await requireParent();
  const result = await syncHouseholdEntitlements(session.userId);
  if (result.ok) {
    revalidatePath("/profile");
    revalidatePath("/etextbooks");
    revalidatePath("/courses");
  }
  return result;
}

export async function connectStudentCoopAction(input: {
  studentId: string;
  code: string;
}): Promise<{ ok: true; coopName: string } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await connectStudentCoop(
    session.userId,
    input.studentId,
    input.code,
  );
  if (result.ok) {
    revalidatePath(`/profile/student/${input.studentId}`);
  }
  return result;
}

export async function disconnectStudentCoopAction(
  studentId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await disconnectStudentCoop(session.userId, studentId);
  if (result.ok) {
    revalidatePath(`/profile/student/${studentId}`);
  }
  return result;
}

export async function toggleStudentAheAction(input: {
  studentId: string;
  enrolled: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await updateStudentAheStatus(
    session.userId,
    input.studentId,
    input.enrolled,
  );
  if (result.ok) {
    revalidatePath(`/profile/student/${input.studentId}`);
  }
  return result;
}

export async function requestStudentAheReviewAction(
  studentId: string,
): Promise<{ ok: true; requestedAt: string } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await requestStudentAheReview(session.userId, studentId);
  if (result.ok) {
    revalidatePath(`/profile/student/${studentId}`);
  }
  return result;
}

export async function reorderStudentsAction(
  orderedIds: string[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await reorderHouseholdStudents(session.userId, orderedIds);
  if (result.ok) {
    revalidatePath("/profile");
    revalidatePath("/dashboard");
    revalidatePath("/courses");
    revalidatePath("/calendar");
    revalidatePath("/gradebook");
    revalidatePath("/assignments");
  }
  return result;
}
