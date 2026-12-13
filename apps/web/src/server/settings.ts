import { and, eq } from "drizzle-orm";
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

export async function getUserSettings(userId: string): Promise<UserSettingsDto> {
  const [row] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  if (!row) return { ...DEFAULT_USER_SETTINGS };

  return {
    fontSize: parseFontSize(row.fontSize),
    colorTheme: parseColorTheme(row.colorTheme),
    timeTracking: row.timeTracking,
    assessmentPasswordMode: parseAssessmentPasswordMode(
      row.assessmentPasswordMode,
    ),
    assessmentPassword: row.assessmentPassword ?? "",
    lateLessonsAlert: row.lateLessonsAlert,
    upcomingAssessmentsAlert: row.upcomingAssessmentsAlert,
    allowImmediateReview: row.allowImmediateReview,
    enableAllReviewByParent: row.enableAllReviewByParent,
    allowSeeGrades: row.allowSeeGrades,
    workAhead: row.workAhead,
    showTimer: row.showTimer,
  };
}

export async function upsertUserSettings(
  userId: string,
  patch: Partial<UserSettingsDto>,
): Promise<UserSettingsDto> {
  const current = await getUserSettings(userId);
  const next: UserSettingsDto = { ...current, ...patch };

  await db
    .insert(userSettings)
    .values({
      userId,
      fontSize: next.fontSize,
      colorTheme: next.colorTheme,
      timeTracking: next.timeTracking,
      assessmentPasswordMode: next.assessmentPasswordMode,
      assessmentPassword: next.assessmentPassword || null,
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
        assessmentPassword: next.assessmentPassword || null,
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
    getUserSettings(parent.id),
    getUserSettings(studentUserId),
  ]);

  return resolveRequiredAssessmentPassword(parentSettings, studentSettings);
}
