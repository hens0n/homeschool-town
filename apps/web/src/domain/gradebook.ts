export type GradeScore = {
  earned: number;
  possible: number;
  category?: string | null;
};

export type GradeDisplayMode = "cumulative" | "report_period";

export const GRADE_DISPLAY_OPTIONS = [
  { value: "cumulative", label: "Cumulative" },
  { value: "report_period", label: "Report Period" },
] as const;

export function parseGradeDisplay(
  raw: string | null | undefined,
): GradeDisplayMode {
  return raw === "report_period" ? "report_period" : "cumulative";
}

export function formatGradeDisplayLabel(
  mode: GradeDisplayMode | string | null | undefined,
): string {
  const match = GRADE_DISPLAY_OPTIONS.find((opt) => opt.value === mode);
  return match ? match.label : "Cumulative";
}

export type GradeWeightCategory = {
  name: string;
  weight: number;
};

export const DEFAULT_GRADE_WEIGHT_CATEGORIES: GradeWeightCategory[] = [
  { name: "Cumulative Review", weight: 15 },
  { name: "Chapter Review", weight: 10 },
  { name: "Worktext", weight: 10 },
  { name: "Test", weight: 40 },
  { name: "Quiz", weight: 25 },
  { name: "Other", weight: 0 },
];

export function parseWeightCategories(
  json: string | null | undefined,
): GradeWeightCategory[] {
  if (!json) {
    return DEFAULT_GRADE_WEIGHT_CATEGORIES.map((c) => ({ ...c }));
  }
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_GRADE_WEIGHT_CATEGORIES.map((c) => ({ ...c }));
    }
    const valid: GradeWeightCategory[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.name === "string" &&
        item.name.trim().length > 0 &&
        typeof item.weight === "number" &&
        Number.isFinite(item.weight) &&
        item.weight >= 0
      ) {
        valid.push({ name: item.name.trim(), weight: item.weight });
      }
    }
    return valid.length > 0
      ? valid
      : DEFAULT_GRADE_WEIGHT_CATEGORIES.map((c) => ({ ...c }));
  } catch {
    return DEFAULT_GRADE_WEIGHT_CATEGORIES.map((c) => ({ ...c }));
  }
}

/** Match an assignment title against configured weight categories (longest match first). */
export function inferWeightCategory(
  title: string,
  categories: GradeWeightCategory[] = DEFAULT_GRADE_WEIGHT_CATEGORIES,
): string {
  const lower = title.toLowerCase();
  const sorted = [...categories]
    .filter((c) => c.name.trim().length > 0 && c.name.trim().toLowerCase() !== "other")
    .sort((a, b) => b.name.trim().length - a.name.trim().length);
  for (const cat of sorted) {
    if (lower.includes(cat.name.trim().toLowerCase())) {
      return cat.name.trim();
    }
  }
  const other = categories.find(
    (c) => c.name.trim().toLowerCase() === "other",
  );
  return other ? other.name.trim() : "Other";
}

function computeUnweightedGrade(scores: GradeScore[]): number | null {
  let earned = 0;
  let possible = 0;
  for (const score of scores) {
    earned += score.earned;
    possible += score.possible;
  }
  if (possible <= 0) return null;
  return Math.round((100 * earned) / possible);
}

/** Percent from graded scores; applies category weights when enabled. */
export function computeCurrentGrade(
  scores: GradeScore[],
  options?: {
    useGradeWeights?: boolean;
    weightCategories?: GradeWeightCategory[];
  },
): number | null {
  if (
    !options?.useGradeWeights ||
    !options.weightCategories ||
    options.weightCategories.length === 0
  ) {
    return computeUnweightedGrade(scores);
  }

  const weightByKey = new Map<string, number>();
  for (const cat of options.weightCategories) {
    weightByKey.set(cat.name.trim().toLowerCase(), cat.weight);
  }

  const totalsByKey = new Map<string, { earned: number; possible: number }>();
  for (const score of scores) {
    if (score.possible <= 0) continue;
    const rawKey = (score.category ?? "").trim().toLowerCase();
    const key = weightByKey.has(rawKey)
      ? rawKey
      : weightByKey.has("other")
        ? "other"
        : rawKey;
    const entry = totalsByKey.get(key) ?? { earned: 0, possible: 0 };
    entry.earned += score.earned;
    entry.possible += score.possible;
    totalsByKey.set(key, entry);
  }

  let weightedSum = 0;
  let activeWeight = 0;
  for (const [key, totals] of totalsByKey) {
    const weight = weightByKey.get(key) ?? 0;
    if (weight <= 0 || totals.possible <= 0) continue;
    const categoryPercent = (100 * totals.earned) / totals.possible;
    weightedSum += categoryPercent * weight;
    activeWeight += weight;
  }

  if (activeWeight > 0) {
    return Math.round(weightedSum / activeWeight);
  }

  return computeUnweightedGrade(scores);
}

/** Letter grade using 10-point (90/80/70/60) or 7-point (93/85/77/70) bands. */
export function letterForPercent(
  percent: number,
  gradeScale: string = "10-point",
): string {
  if (gradeScale === "7-point") {
    if (percent >= 93) return "A";
    if (percent >= 85) return "B";
    if (percent >= 77) return "C";
    if (percent >= 70) return "D";
    return "F";
  }
  if (percent >= 90) return "A";
  if (percent >= 80) return "B";
  if (percent >= 70) return "C";
  if (percent >= 60) return "D";
  return "F";
}

export function formatCurrentGrade(
  percent: number | null,
  gradeScale: string = "10-point",
): string {
  if (percent == null) return "—";
  return `${percent}% ${letterForPercent(percent, gradeScale)}`;
}

export function formatCourseGrade(
  percent: number | null,
  gradeScale: string = "10-point",
): string {
  return `Your Grade: ${formatCurrentGrade(percent, gradeScale)}`;
}

export function gradebookOverviewHeading(studentName: string | null): string {
  if (studentName == null) return "Gradebook";
  return `${studentName}'s Gradebook`;
}

export function studentGradebookOverviewHeading(): string {
  return "My Gradebook";
}

export function studentGradebookBackLabel(): string {
  return "Back to My Gradebook";
}

export function studentCourseGradebookLabel(): string {
  return "Course Gradebook";
}

export function studentCourseGradebookHref(courseId: string): string {
  return `/student/gradebook/${courseId}`;
}

export function parentCourseGradebookLabel(): string {
  return "Gradebook";
}

export function parentCourseGradebookHref(courseId: string): string {
  return `/gradebook/${courseId}`;
}

/** Default school year report periods. Read-only. */
export function reportPeriods(): string[] {
  return [
    "Semester 1 Period Aug 03 2026–Dec 18 2026",
    "Semester 2 Period Dec 19 2026–May 14 2027",
  ];
}

export type ReportPeriodDto = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isDefault: boolean;
};

export const DEFAULT_REPORT_PERIODS: ReportPeriodDto[] = [
  {
    id: "default-s1",
    name: "Semester 1 Period Aug 03 2026–Dec 18 2026",
    startDate: "2026-08-03",
    endDate: "2026-12-18",
    isDefault: true,
  },
  {
    id: "default-s2",
    name: "Semester 2 Period Dec 19 2026–May 14 2027",
    startDate: "2026-12-19",
    endDate: "2027-05-14",
    isDefault: true,
  },
];

export function effectiveTakingDate(
  completedDate: string | null | undefined,
  dueDate: string | null,
): string | null {
  return completedDate || dueDate;
}

export function takingInReportPeriod(
  dueDate: string | null,
  period: Pick<ReportPeriodDto, "startDate" | "endDate"> | null,
): boolean {
  if (!period) return true;
  if (!dueDate) return false;
  return dueDate >= period.startDate && dueDate <= period.endDate;
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function emptyGradebookTabMessage(): string {
  return "No Assignments Found";
}

/** Keep titles that contain the query. A blank query keeps every row. */
export function filterGradebookByTitle<T extends { title: string }>(
  rows: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => row.title.toLowerCase().includes(needle));
}

/** Lesson due date as "Nov 16", or an em dash when the lesson has none. */
export function formatGradebookDate(iso: string | null): string {
  if (iso == null) return "—";
  const [, month, day] = iso.split("-");
  return `${SHORT_MONTHS[Number(month) - 1]} ${Number(day)}`;
}

/** Possible points for an ungraded row. Graded rows keep that number inside the score. */
export function formatPossiblePoints(row: {
  graded: boolean;
  status?: string;
  pointsPossible: number | null;
}): string | null {
  if (row.graded || row.status === "Skipped" || row.pointsPossible == null) {
    return null;
  }
  return String(row.pointsPossible);
}

export type CourseGradeSettings = {
  credits: number;
  gradeScale: string;
  gradeDisplay: GradeDisplayMode;
  useGradeWeights: boolean;
  weightCategories: GradeWeightCategory[];
};

export const DEFAULT_COURSE_GRADE_SETTINGS: CourseGradeSettings = {
  credits: 1,
  gradeScale: "10-point",
  gradeDisplay: "cumulative",
  useGradeWeights: true,
  weightCategories: DEFAULT_GRADE_WEIGHT_CATEGORIES.map((c) => ({ ...c })),
};

export function validateGradeSettings(
  input: CourseGradeSettings,
): { ok: true } | { ok: false; error: string } {
  if (!Number.isFinite(input.credits) || input.credits <= 0) {
    return { ok: false, error: "Credits must be greater than 0" };
  }
  if (input.gradeScale !== "10-point" && input.gradeScale !== "7-point") {
    return { ok: false, error: "Invalid grade scale" };
  }
  if (
    input.gradeDisplay !== "cumulative" &&
    input.gradeDisplay !== "report_period"
  ) {
    return { ok: false, error: "Invalid grade display" };
  }
  if (input.useGradeWeights) {
    if (!input.weightCategories || input.weightCategories.length === 0) {
      return { ok: false, error: "Add at least one weight category" };
    }
    const seen = new Set<string>();
    let total = 0;
    for (const cat of input.weightCategories) {
      const name = cat.name.trim();
      if (!name) {
        return { ok: false, error: "Category names cannot be empty" };
      }
      const key = name.toLowerCase();
      if (seen.has(key)) {
        return { ok: false, error: `Duplicate weight category: ${name}` };
      }
      seen.add(key);
      if (!Number.isFinite(cat.weight) || cat.weight < 0 || cat.weight > 100) {
        return { ok: false, error: "Weights must be between 0 and 100" };
      }
      total += cat.weight;
    }
    if (Math.round(total) !== 100) {
      return { ok: false, error: "Weights must total 100%" };
    }
  }
  return { ok: true };
}

export function formatGradeWeightsSummary(
  settings: Pick<CourseGradeSettings, "useGradeWeights" | "weightCategories">,
): string {
  if (!settings.useGradeWeights) {
    return "Unweighted";
  }
  const active = settings.weightCategories.filter((c) => c.weight > 0);
  const list = active.length > 0 ? active : settings.weightCategories;
  return list.map((c) => `${c.name} ${c.weight}%`).join(" · ");
}

export function formatTakingScore(
  row: {
    graded: boolean;
    pointsEarned: number | null;
    pointsPossible: number | null;
  },
  gradeScale: string = "10-point",
): string {
  if (row.pointsEarned == null || row.pointsPossible == null) return "—";
  const fraction = `${row.pointsEarned} / ${row.pointsPossible}`;
  if (!row.graded || row.pointsPossible <= 0) return fraction;
  const percent = Math.round((100 * row.pointsEarned) / row.pointsPossible);
  return `${fraction} · ${formatCurrentGrade(percent, gradeScale)}`;
}

export type GradebookCsvRow = {
  title: string;
  status: string;
  graded: boolean;
  pointsEarned: number | null;
  pointsPossible: number | null;
};

function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function rowGrade(
  row: GradebookCsvRow,
  gradeScale: string = "10-point",
): { percent: string; grade: string } {
  if (
    !row.graded ||
    row.pointsEarned == null ||
    row.pointsPossible == null ||
    row.pointsPossible <= 0
  ) {
    return { percent: "", grade: "" };
  }
  const percent = Math.round((100 * row.pointsEarned) / row.pointsPossible);
  return {
    percent: String(percent),
    grade: formatCurrentGrade(percent, gradeScale),
  };
}

export function gradebookCsv(
  rows: GradebookCsvRow[],
  gradeScale: string = "10-point",
): string {
  const header =
    "Assignment,Status,Points Earned,Possible Points,Percentage,Grade";
  const lines = rows.map((row) => {
    const grade = rowGrade(row, gradeScale);
    const status = row.graded ? "Graded" : row.status;
    return [
      row.title,
      status,
      row.graded && row.pointsEarned != null ? String(row.pointsEarned) : "",
      row.pointsPossible != null ? String(row.pointsPossible) : "",
      grade.percent,
      grade.grade,
    ]
      .map(csvField)
      .join(",");
  });
  return `\uFEFF${[header, ...lines].join("\n")}\n`;
}

export function gradebookCsvFilename(courseTitle: string, studentName: string): string {
  const safe = `${courseTitle}-${studentName}`.replace(/[\\/:*?"<>|]/g, "");
  return `${safe}.csv`;
}

export function canInlineEditGradebookRow(row: {
  status: string;
  pointsPossible: number | null;
}): boolean {
  return (
    row.status !== "Skipped" &&
    row.pointsPossible != null &&
    row.pointsPossible > 0
  );
}

export function collectGradebookInlineUpdates(
  rows: Array<{
    id: string;
    graded: boolean;
    status: string;
    pointsEarned: number | null;
    pointsPossible: number | null;
  }>,
  drafts: Record<string, string>,
): Array<{ takingId: string; pointsEarned: number }> {
  const updates: Array<{ takingId: string; pointsEarned: number }> = [];
  for (const row of rows) {
    if (!canInlineEditGradebookRow(row)) continue;
    const raw = drafts[row.id];
    if (raw == null) continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const value = Number(trimmed);
    if (!Number.isFinite(value) || value < 0) continue;
    if (row.graded && row.pointsEarned === value) continue;
    updates.push({ takingId: row.id, pointsEarned: value });
  }
  return updates;
}
