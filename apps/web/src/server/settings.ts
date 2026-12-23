import { cache } from "react";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "@/auth/password";
import { db } from "@/db/client";
import { userSettings, users } from "@/db/schema";
import {
  DEFAULT_USER_SETTINGS,
  parseAssessmentPasswordMode,
  parseColorTheme,
  parseFontSize,
  resolveRequiredAssessmentPassword,
  type UserSettingsDto,
} from "@/domain/settings";

export type UserSettingsPatch = Omit<
  Partial<UserSettingsDto>,
  "hasAssessmentPassword"
> & {
  assessmentPassword?: string | null;
};

async function getUserSettingsWithSecret(userId: string): Promise<{
  dto: UserSettingsDto;
  assessmentPasswordStored: string | null;
}> {
  const [[row], [userRow]] = await Promise.all([
    db
      .select()
      .from(userSettings)
      .where(eq(userSettings.userId, userId))
      .limit(1),
    db
      .select({ themePreference: users.themePreference })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
  ]);

  const colorTheme = parseColorTheme(
    userRow?.themePreference ?? row?.colorTheme,
  );

  if (!row) {
    return {
      dto: {
        ...DEFAULT_USER_SETTINGS,
        colorTheme,
      },
      assessmentPasswordStored: null,
    };
  }

  const storedSecret = row.assessmentPassword?.trim() || null;

  return {
    dto: {
      fontSize: parseFontSize(row.fontSize),
      colorTheme,
      timeTracking: row.timeTracking,
      assessmentPasswordMode: parseAssessmentPasswordMode(
        row.assessmentPasswordMode,
      ),
      hasAssessmentPassword: storedSecret !== null,
      lateLessonsAlert: row.lateLessonsAlert,
      upcomingAssessmentsAlert: row.upcomingAssessmentsAlert,
      allowImmediateReview: row.allowImmediateReview,
      enableAllReviewByParent: row.enableAllReviewByParent,
      allowSeeGrades: row.allowSeeGrades,
      workAhead: row.workAhead,
      showTimer: row.showTimer,
    },
    assessmentPasswordStored: storedSecret,
  };
}

async function getUserSettingsUncached(
  userId: string,
): Promise<UserSettingsDto> {
  return (await getUserSettingsWithSecret(userId)).dto;
}

export const getUserSettings = cache(getUserSettingsUncached);

export async function upsertUserSettings(
  userId: string,
  patch: UserSettingsPatch,
): Promise<UserSettingsDto> {
  const { dto: current, assessmentPasswordStored: currentSecret } =
    await getUserSettingsWithSecret(userId);

  let nextSecret: string | null = currentSecret;
  if (patch.assessmentPassword === null) {
    nextSecret = null;
  } else if (patch.assessmentPassword !== undefined) {
    const trimmed = patch.assessmentPassword.trim();
    nextSecret = trimmed.length > 0 ? await hashPassword(trimmed) : null;
  }

  const next: UserSettingsDto = {
    fontSize: patch.fontSize ?? current.fontSize,
    colorTheme: patch.colorTheme ?? current.colorTheme,
    timeTracking: patch.timeTracking ?? current.timeTracking,
    assessmentPasswordMode:
      patch.assessmentPasswordMode ?? current.assessmentPasswordMode,
    hasAssessmentPassword: nextSecret !== null,
    lateLessonsAlert: patch.lateLessonsAlert ?? current.lateLessonsAlert,
    upcomingAssessmentsAlert:
      patch.upcomingAssessmentsAlert ?? current.upcomingAssessmentsAlert,
    allowImmediateReview:
      patch.allowImmediateReview ?? current.allowImmediateReview,
    enableAllReviewByParent:
      patch.enableAllReviewByParent ?? current.enableAllReviewByParent,
    allowSeeGrades: patch.allowSeeGrades ?? current.allowSeeGrades,
    workAhead: patch.workAhead ?? current.workAhead,
    showTimer: patch.showTimer ?? current.showTimer,
  };

  await db
    .insert(userSettings)
    .values({
      userId,
      fontSize: next.fontSize,
      colorTheme: next.colorTheme,
      timeTracking: next.timeTracking,
      assessmentPasswordMode: next.assessmentPasswordMode,
      assessmentPassword: nextSecret,
      lateLessonsAlert: next.lateLessonsAlert,
      upcomingAssessmentsAlert: next.upcomingAssessmentsAlert,
      allowImmediateReview: next.allowImmediateReview,
      enableAllReviewByParent: next.enableAllReviewByParent,
      allowSeeGrades: next.allowSeeGrades,
      workAhead: next.workAhead,
      showTimer: next.showTimer,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: {
        fontSize: next.fontSize,
        colorTheme: next.colorTheme,
        timeTracking: next.timeTracking,
        assessmentPasswordMode: next.assessmentPasswordMode,
        assessmentPassword: nextSecret,
        lateLessonsAlert: next.lateLessonsAlert,
        upcomingAssessmentsAlert: next.upcomingAssessmentsAlert,
        allowImmediateReview: next.allowImmediateReview,
        enableAllReviewByParent: next.enableAllReviewByParent,
        allowSeeGrades: next.allowSeeGrades,
        workAhead: next.workAhead,
        showTimer: next.showTimer,
        updatedAt: new Date(),
      },
    });

  if (patch.colorTheme !== undefined) {
    await db
      .update(users)
      .set({ themePreference: next.colorTheme })
      .where(eq(users.id, userId));
  }

  return next;
}

export async function getRequiredAssessmentPasswordForStudent(
  studentUserId: string,
): Promise<string | null> {
  const [student] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);
  if (!student) return null;

  const [parent] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.householdId, student.householdId),
        eq(users.role, "parent"),
      ),
    )
    .limit(1);

  if (!parent) return null;

  const [parentSettings, studentSettings] = await Promise.all([
    getUserSettingsWithSecret(parent.id),
    getUserSettingsWithSecret(studentUserId),
  ]);

  const source = resolveRequiredAssessmentPassword(
    parentSettings.dto,
    studentSettings.dto,
  );
  if (source === "parent") return parentSettings.assessmentPasswordStored;
  if (source === "student") return studentSettings.assessmentPasswordStored;
  return null;
}
