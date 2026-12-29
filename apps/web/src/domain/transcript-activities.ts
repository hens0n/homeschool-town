import { formatCsv } from "@/domain/csv";
import {
  extracurricularCategoryLabel,
  isExtracurricularCategory,
  type ExtracurricularCategory,
} from "@/domain/records";

export const HONOR_LEVELS = [
  "school",
  "local",
  "regional",
  "state",
  "national",
  "international",
] as const;
export type HonorLevel = (typeof HONOR_LEVELS)[number];

export function isHonorLevel(value: string): value is HonorLevel {
  return (HONOR_LEVELS as readonly string[]).includes(value);
}

export function honorLevelLabel(level: HonorLevel): string {
  switch (level) {
    case "school":
      return "School";
    case "local":
      return "Local / Community";
    case "regional":
      return "Regional";
    case "state":
      return "State";
    case "national":
      return "National";
    case "international":
      return "International";
  }
}

export const ACTIVITY_GRADE_LEVELS = [8, 9, 10, 11, 12] as const;
export type ActivityGradeLevel = (typeof ACTIVITY_GRADE_LEVELS)[number];

export function isActivityGradeLevel(
  value: number | null | undefined,
): value is ActivityGradeLevel {
  return (
    value != null &&
    (ACTIVITY_GRADE_LEVELS as readonly number[]).includes(value)
  );
}

export function roundHours(hours: number): number {
  return Math.round(hours * 100) / 100;
}

/** Format sorted unique grade levels into a compact transcript span, e.g. [9,10,11] -> "9–11". */
export function formatGradeSpan(grades: ReadonlyArray<number>): string {
  const unique = [...new Set(grades.filter((g) => Number.isInteger(g)))].sort(
    (a, b) => a - b,
  );
  if (unique.length === 0) return "—";
  const parts: string[] = [];
  let start = unique[0];
  let end = unique[0];
  for (let i = 1; i < unique.length; i++) {
    const val = unique[i];
    if (val === end + 1) {
      end = val;
    } else {
      parts.push(start === end ? String(start) : `${start}–${end}`);
      start = val;
      end = val;
    }
  }
  parts.push(start === end ? String(start) : `${start}–${end}`);
  return parts.join(", ");
}

export type TranscriptActivityEntry = {
  id: string;
  activity: string;
  category: string;
  organization: string | null;
  positionRole: string | null;
  gradeLevel: number | null;
  supervisorName: string | null;
  supervisorContact: string | null;
  verified: boolean;
  includeOnTranscript: boolean;
  activityDate: string;
  hours: number;
  notes: string | null;
};

export type GroupedTranscriptActivity = {
  key: string;
  activity: string;
  category: ExtracurricularCategory;
  organization: string | null;
  positionRole: string | null;
  gradeLevels: number[];
  gradeSpan: string;
  totalHours: number;
  verifiedHours: number;
  allVerified: boolean;
  sessionCount: number;
  firstDate: string;
  lastDate: string;
  supervisorName: string | null;
};

export type GroupedTranscriptActivitiesSummary = {
  communityService: GroupedTranscriptActivity[];
  extracurriculars: GroupedTranscriptActivity[];
  totalVolunteerHours: number;
  verifiedVolunteerHours: number;
  totalExtracurricularHours: number;
  totalActivityHours: number;
  hoursByGrade: Record<number, number>;
  hoursByCategory: Record<string, number>;
};

export function groupActivitiesForTranscript(
  entries: ReadonlyArray<TranscriptActivityEntry>,
): GroupedTranscriptActivitiesSummary {
  const included = entries.filter((e) => e.includeOnTranscript);
  const groups = new Map<
    string,
    {
      activity: string;
      category: ExtracurricularCategory;
      organization: string | null;
      positionRole: string | null;
      grades: Set<number>;
      totalHours: number;
      verifiedHours: number;
      verifiedCount: number;
      sessionCount: number;
      firstDate: string;
      lastDate: string;
      supervisorName: string | null;
    }
  >();

  let totalVolunteerHours = 0;
  let verifiedVolunteerHours = 0;
  let totalExtracurricularHours = 0;
  const hoursByGrade: Record<number, number> = {};
  const hoursByCategory: Record<string, number> = {};

  for (const entry of included) {
    const category: ExtracurricularCategory = isExtracurricularCategory(
      entry.category,
    )
      ? entry.category
      : "other";
    const safeHours =
      Number.isFinite(entry.hours) && entry.hours > 0 ? entry.hours : 0;
    const orgNorm = (entry.organization ?? "").trim().toLowerCase();
    const actNorm = entry.activity.trim().toLowerCase();
    const key = `${category}::${actNorm}::${orgNorm}`;

    const existing = groups.get(key);
    if (!existing) {
      const grades = new Set<number>();
      if (isActivityGradeLevel(entry.gradeLevel)) {
        grades.add(entry.gradeLevel);
      }
      groups.set(key, {
        activity: entry.activity.trim(),
        category,
        organization: entry.organization?.trim() || null,
        positionRole: entry.positionRole?.trim() || null,
        grades,
        totalHours: safeHours,
        verifiedHours: entry.verified ? safeHours : 0,
        verifiedCount: entry.verified ? 1 : 0,
        sessionCount: 1,
        firstDate: entry.activityDate,
        lastDate: entry.activityDate,
        supervisorName: entry.supervisorName?.trim() || null,
      });
    } else {
      existing.totalHours += safeHours;
      if (entry.verified) {
        existing.verifiedHours += safeHours;
        existing.verifiedCount += 1;
      }
      existing.sessionCount += 1;
      if (isActivityGradeLevel(entry.gradeLevel)) {
        existing.grades.add(entry.gradeLevel);
      }
      if (entry.activityDate < existing.firstDate) {
        existing.firstDate = entry.activityDate;
      }
      if (entry.activityDate >= existing.lastDate) {
        existing.lastDate = entry.activityDate;
        if (entry.positionRole?.trim()) {
          existing.positionRole = entry.positionRole.trim();
        }
        if (entry.supervisorName?.trim()) {
          existing.supervisorName = entry.supervisorName.trim();
        }
      } else {
        if (!existing.positionRole && entry.positionRole?.trim()) {
          existing.positionRole = entry.positionRole.trim();
        }
        if (!existing.supervisorName && entry.supervisorName?.trim()) {
          existing.supervisorName = entry.supervisorName.trim();
        }
      }
    }

    if (category === "volunteer") {
      totalVolunteerHours += safeHours;
      if (entry.verified) verifiedVolunteerHours += safeHours;
    } else {
      totalExtracurricularHours += safeHours;
    }
    if (isActivityGradeLevel(entry.gradeLevel)) {
      hoursByGrade[entry.gradeLevel] = roundHours(
        (hoursByGrade[entry.gradeLevel] ?? 0) + safeHours,
      );
    }
    hoursByCategory[category] = roundHours(
      (hoursByCategory[category] ?? 0) + safeHours,
    );
  }

  const allGrouped: GroupedTranscriptActivity[] = [];
  for (const [key, g] of groups.entries()) {
    const gradeLevels = [...g.grades].sort((a, b) => a - b);
    allGrouped.push({
      key,
      activity: g.activity,
      category: g.category,
      organization: g.organization,
      positionRole: g.positionRole,
      gradeLevels,
      gradeSpan: formatGradeSpan(gradeLevels),
      totalHours: roundHours(g.totalHours),
      verifiedHours: roundHours(g.verifiedHours),
      allVerified: g.sessionCount > 0 && g.verifiedCount === g.sessionCount,
      sessionCount: g.sessionCount,
      firstDate: g.firstDate,
      lastDate: g.lastDate,
      supervisorName: g.supervisorName,
    });
  }

  allGrouped.sort(
    (a, b) =>
      b.totalHours - a.totalHours || a.activity.localeCompare(b.activity),
  );

  return {
    communityService: allGrouped.filter((g) => g.category === "volunteer"),
    extracurriculars: allGrouped.filter((g) => g.category !== "volunteer"),
    totalVolunteerHours: roundHours(totalVolunteerHours),
    verifiedVolunteerHours: roundHours(verifiedVolunteerHours),
    totalExtracurricularHours: roundHours(totalExtracurricularHours),
    totalActivityHours: roundHours(
      totalVolunteerHours + totalExtracurricularHours,
    ),
    hoursByGrade,
    hoursByCategory,
  };
}

export function computeServiceHoursProgress(input: {
  loggedHours: number;
  verifiedHours: number;
  targetHours: number | null;
}): {
  loggedHours: number;
  verifiedHours: number;
  targetHours: number | null;
  remainingHours: number | null;
  percentComplete: number | null;
  met: boolean;
} {
  const logged = roundHours(Math.max(0, input.loggedHours));
  const verified = roundHours(Math.max(0, input.verifiedHours));
  const target =
    input.targetHours != null &&
    Number.isFinite(input.targetHours) &&
    input.targetHours > 0
      ? roundHours(input.targetHours)
      : null;

  if (target == null) {
    return {
      loggedHours: logged,
      verifiedHours: verified,
      targetHours: null,
      remainingHours: null,
      percentComplete: null,
      met: false,
    };
  }

  const remainingHours = roundHours(Math.max(0, target - logged));
  const percentComplete = Math.min(100, Math.round((logged / target) * 100));
  return {
    loggedHours: logged,
    verifiedHours: verified,
    targetHours: target,
    remainingHours,
    percentComplete,
    met: logged >= target,
  };
}

export type ServiceCsvRowInput = {
  activityDate: string;
  studentName: string;
  activity: string;
  category: string;
  organization: string | null;
  positionRole: string | null;
  gradeLevel: number | null;
  hours: number;
  verified: boolean;
  supervisorName: string | null;
  supervisorContact: string | null;
  includeOnTranscript: boolean;
  notes: string | null;
};

export function activitiesServiceCsv(rows: ServiceCsvRowInput[]): string {
  return formatCsv(
    [
      "Date",
      "Student",
      "Category",
      "Activity",
      "Organization",
      "Role",
      "Grade",
      "Hours",
      "Verified",
      "Supervisor",
      "Supervisor Contact",
      "Include On Transcript",
      "Notes",
    ],
    rows.map((r) => [
      r.activityDate,
      r.studentName,
      extracurricularCategoryLabel(
        isExtracurricularCategory(r.category) ? r.category : "other",
      ),
      r.activity,
      r.organization ?? "",
      r.positionRole ?? "",
      r.gradeLevel != null ? String(r.gradeLevel) : "",
      String(roundHours(r.hours)),
      r.verified ? "Yes" : "No",
      r.supervisorName ?? "",
      r.supervisorContact ?? "",
      r.includeOnTranscript ? "Yes" : "No",
      r.notes ?? "",
    ]),
  );
}

export function serviceLogHref(input: {
  studentId: string;
  schoolName: string;
}): string | null {
  const school = input.schoolName.trim();
  if (!input.studentId || !school) return null;
  const params = new URLSearchParams({
    student: input.studentId,
    school,
  });
  return `/profile/transcript/service-log?${params.toString()}`;
}
