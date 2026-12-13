import {
  getThemeColorScheme,
  parseThemePreference,
  type ThemeColorScheme,
  type ThemePreference,
} from "@/domain/themes";

export type FontSizeOption = "small" | "medium" | "large";
export type ColorThemeOption = ThemePreference;
export type AssessmentPasswordMode = "none" | "same" | "per_student";

export type UserSettingsDto = {
  fontSize: FontSizeOption;
  colorTheme: ColorThemeOption;
  timeTracking: boolean;
  assessmentPasswordMode: AssessmentPasswordMode;
  assessmentPassword: string;
  lateLessonsAlert: boolean;
  upcomingAssessmentsAlert: boolean;
  allowImmediateReview: boolean;
  enableAllReviewByParent: boolean;
  allowSeeGrades: boolean;
  workAhead: boolean;
  showTimer: boolean;
};

export const DEFAULT_USER_SETTINGS: UserSettingsDto = {
  fontSize: "medium",
  colorTheme: "default",
  timeTracking: true,
  assessmentPasswordMode: "none",
  assessmentPassword: "",
  lateLessonsAlert: true,
  upcomingAssessmentsAlert: true,
  allowImmediateReview: false,
  enableAllReviewByParent: false,
  allowSeeGrades: true,
  workAhead: true,
  showTimer: true,
};

export function parseFontSize(raw: string | null | undefined): FontSizeOption {
  if (raw === "small" || raw === "large") return raw;
  return "medium";
}

export function parseColorTheme(
  raw: string | null | undefined,
): ColorThemeOption {
  return parseThemePreference(raw);
}

export function parseAssessmentPasswordMode(
  raw: string | null | undefined,
): AssessmentPasswordMode {
  if (raw === "same" || raw === "per_student") return raw;
  return "none";
}

/**
 * Resolve the required assessment password for a student based on parent mode
 * and optional per-student password. Returns null when no password is required.
 */
export function resolveRequiredAssessmentPassword(
  parentSettings: Pick<
    UserSettingsDto,
    "assessmentPasswordMode" | "assessmentPassword"
  >,
  studentSettings: Pick<UserSettingsDto, "assessmentPassword">,
): string | null {
  if (parentSettings.assessmentPasswordMode === "same") {
    const pw = parentSettings.assessmentPassword.trim();
    return pw.length > 0 ? pw : null;
  }
  if (parentSettings.assessmentPasswordMode === "per_student") {
    const pw = studentSettings.assessmentPassword.trim();
    return pw.length > 0 ? pw : null;
  }
  return null;
}

/**
 * Determine whether a student may open the read-only review screen for a taking.
 */
export function canStudentReviewTaking(input: {
  flow: string;
  status: string;
  allowImmediateReview: boolean;
}): "review" | "pending" | "none" {
  if (input.flow !== "OnlineAssessment" && input.flow !== "EcontentTask") {
    return "none";
  }
  if (input.status === "Done" || input.status === "Locked") {
    return "review";
  }
  if (input.status === "Submitted") {
    return input.allowImmediateReview ? "review" : "pending";
  }
  return "none";
}

export function shellAppearanceClasses(
  settings: Pick<UserSettingsDto, "fontSize" | "colorTheme">,
): {
  dataTheme: string;
  dataThemeScheme: ThemeColorScheme;
  dataFontSize: string;
  className: string;
} {
  const fontClass =
    settings.fontSize === "large"
      ? "text-[17px]"
      : settings.fontSize === "small"
        ? "text-[13px]"
        : "";
  const themeClass =
    settings.colorTheme === "blue"
      ? "accent-blue-600"
      : settings.colorTheme === "yellow"
        ? "accent-amber-500"
        : settings.colorTheme === "green"
          ? "accent-emerald-600"
          : "";
  return {
    dataTheme: settings.colorTheme,
    dataThemeScheme: getThemeColorScheme(settings.colorTheme),
    dataFontSize: settings.fontSize,
    className: [fontClass, themeClass].filter(Boolean).join(" "),
  };
}

export function isLessonLockedByWorkAhead(
  dueDate: string | null,
  todayIso: string,
  workAhead: boolean,
): boolean {
  if (workAhead) return false;
  if (!dueDate) return false;
  return dueDate > todayIso;
}
