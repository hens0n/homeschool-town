export const SUBJECT_AREAS = [
  {
    key: "english",
    label: "English Language Arts",
    shortLabel: "English",
    alabamaNote: "English 9, 10, 11, 12 (or AP/IB/Dual Enrollment)",
  },
  {
    key: "math",
    label: "Mathematics",
    shortLabel: "Math",
    alabamaNote: "Algebra I, Geometry, Algebra II, + 1 additional math",
  },
  {
    key: "science",
    label: "Science",
    shortLabel: "Science",
    alabamaNote: "Biology, Physical Science/Chemistry/Physics, + 2 sciences",
  },
  {
    key: "social_studies",
    label: "Social Studies",
    shortLabel: "Social Studies",
    alabamaNote: "World History, US History I & II, Government (0.5), Economics (0.5)",
  },
  {
    key: "pe",
    label: "Physical Education",
    shortLabel: "PE",
    alabamaNote: "Beginning Kinesiology or JROTC",
  },
  {
    key: "career_prep",
    label: "Career Preparedness",
    shortLabel: "Career Prep",
    alabamaNote: "Includes Financial Literacy instruction & assessment",
  },
  {
    key: "health",
    label: "Health Education",
    shortLabel: "Health",
    alabamaNote: "0.5 credit standard in Alabama",
  },
  {
    key: "cte_lang_arts",
    label: "CTE / World Languages / Arts",
    shortLabel: "CTE / Lang / Arts",
    alabamaNote: "3.0 combined (many 4-year colleges expect 2.0 foreign language)",
  },
  {
    key: "electives",
    label: "Electives",
    shortLabel: "Electives",
    alabamaNote: "Additional electives to reach graduation total",
  },
] as const;

export type SubjectAreaKey = (typeof SUBJECT_AREAS)[number]["key"];

export const SUBJECT_AREA_KEYS: readonly SubjectAreaKey[] = SUBJECT_AREAS.map(
  (s) => s.key,
);

export const PLAN_GRADE_LEVELS = [8, 9, 10, 11, 12] as const;
export type PlanGradeLevel = (typeof PLAN_GRADE_LEVELS)[number];

export const PLANNED_COURSE_STATUSES = [
  "planned",
  "in_progress",
  "completed",
] as const;
export type PlannedCourseStatus = (typeof PLANNED_COURSE_STATUSES)[number];

export const HONORS_LEVELS = ["standard", "honors", "ap_de"] as const;
export type HonorsLevel = (typeof HONORS_LEVELS)[number];

export function isHonorsLevel(value: string): value is HonorsLevel {
  return (HONORS_LEVELS as readonly string[]).includes(value);
}

export function honorsLevelLabel(level: HonorsLevel): string {
  if (level === "honors") return "Honors (+0.5)";
  if (level === "ap_de") return "AP / Dual Enrollment (+1.0)";
  return "Standard";
}

export function honorsLevelShortLabel(level: HonorsLevel): string | null {
  if (level === "honors") return "Honors";
  if (level === "ap_de") return "AP/DE";
  return null;
}

export function honorsBonusPoints(level: HonorsLevel): number {
  if (level === "honors") return 0.5;
  if (level === "ap_de") return 1.0;
  return 0;
}

export type SubjectTargets = Record<SubjectAreaKey, number>;

export type TrackPresetKey = "alabama_option_a" | "alabama_option_b";

export type TrackPreset = {
  key: TrackPresetKey;
  name: string;
  description: string;
  targets: SubjectTargets;
};

export const ALABAMA_TRACK_PRESETS: Record<TrackPresetKey, TrackPreset> = {
  alabama_option_a: {
    key: "alabama_option_a",
    name: "Alabama Option A (General)",
    description:
      "Standard 24-credit Alabama High School Diploma (college-prep baseline).",
    targets: {
      english: 4,
      math: 4,
      science: 4,
      social_studies: 4,
      pe: 1,
      career_prep: 1,
      health: 0.5,
      cte_lang_arts: 3,
      electives: 2.5,
    },
  },
  alabama_option_b: {
    key: "alabama_option_b",
    name: "Alabama Option B (Workforce)",
    description:
      "24-credit Workforce Pathways Diploma (2 Math, 2 Science, 3 CTE, 6.5 Electives).",
    targets: {
      english: 4,
      math: 2,
      science: 2,
      social_studies: 4,
      pe: 1,
      career_prep: 1,
      health: 0.5,
      cte_lang_arts: 3,
      electives: 6.5,
    },
  },
};

export type PlanMilestone = {
  id: string;
  label: string;
  category: string;
  completed: boolean;
  notes: string;
};

export const DEFAULT_ALABAMA_MILESTONES: readonly PlanMilestone[] = [
  {
    id: "act-sat",
    label: "ACT / SAT Exam",
    category: "Testing",
    completed: false,
    notes: "",
  },
  {
    id: "ccr-indicator",
    label: "College & Career Readiness (CCR) Indicator",
    category: "Alabama 2026+",
    completed: false,
    notes: "ACT benchmark, AP/IB, Dual Enrollment, WorkKeys, CS, or CTE credential",
  },
  {
    id: "civics-exam",
    label: "Alabama Civics Exam",
    category: "Civics",
    completed: false,
    notes: "",
  },
  {
    id: "financial-literacy",
    label: "Financial Literacy Assessment",
    category: "Career Prep",
    completed: false,
    notes: "Typically completed within Career Preparedness",
  },
  {
    id: "fafsa",
    label: "FAFSA Submission or Waiver",
    category: "Senior Year",
    completed: false,
    notes: "",
  },
  {
    id: "community-service",
    label: "Community Service / Volunteer Hours",
    category: "Extracurricular",
    completed: false,
    notes: "",
  },
];

export type DefaultPoolCourseSeed = {
  title: string;
  subjectArea: SubjectAreaKey;
  defaultCredits: number;
  recommendedGrade: PlanGradeLevel | null;
  notes: string | null;
};

export const DEFAULT_ALABAMA_COURSE_POOL: readonly DefaultPoolCourseSeed[] = [
  // English
  { title: "English 9", subjectArea: "english", defaultCredits: 1, recommendedGrade: 9, notes: null },
  { title: "English 10", subjectArea: "english", defaultCredits: 1, recommendedGrade: 10, notes: null },
  { title: "English 11", subjectArea: "english", defaultCredits: 1, recommendedGrade: 11, notes: null },
  { title: "English 12", subjectArea: "english", defaultCredits: 1, recommendedGrade: 12, notes: null },
  // Math
  { title: "Algebra I", subjectArea: "math", defaultCredits: 1, recommendedGrade: 9, notes: "Can also be taken in 8th grade for HS credit" },
  { title: "Geometry", subjectArea: "math", defaultCredits: 1, recommendedGrade: 10, notes: null },
  { title: "Algebra II with Trigonometry", subjectArea: "math", defaultCredits: 1, recommendedGrade: 11, notes: null },
  { title: "Precalculus", subjectArea: "math", defaultCredits: 1, recommendedGrade: 12, notes: null },
  { title: "Consumer Math / Statistics", subjectArea: "math", defaultCredits: 1, recommendedGrade: 12, notes: null },
  // Science
  { title: "Biology", subjectArea: "science", defaultCredits: 1, recommendedGrade: 9, notes: "Required lab science" },
  { title: "Physical Science", subjectArea: "science", defaultCredits: 1, recommendedGrade: 10, notes: "Satisfies physical science requirement" },
  { title: "Chemistry", subjectArea: "science", defaultCredits: 1, recommendedGrade: 10, notes: "Satisfies physical science requirement" },
  { title: "Physics", subjectArea: "science", defaultCredits: 1, recommendedGrade: 11, notes: null },
  { title: "Human Anatomy & Physiology", subjectArea: "science", defaultCredits: 1, recommendedGrade: 12, notes: null },
  // Social Studies
  { title: "World History", subjectArea: "social_studies", defaultCredits: 1, recommendedGrade: 9, notes: null },
  { title: "United States History I", subjectArea: "social_studies", defaultCredits: 1, recommendedGrade: 10, notes: null },
  { title: "United States History II", subjectArea: "social_studies", defaultCredits: 1, recommendedGrade: 11, notes: null },
  { title: "United States Government", subjectArea: "social_studies", defaultCredits: 0.5, recommendedGrade: 12, notes: "Semester course" },
  { title: "Economics", subjectArea: "social_studies", defaultCredits: 0.5, recommendedGrade: 12, notes: "Semester course" },
  // PE, Career Prep, Health
  { title: "Beginning Kinesiology (PE)", subjectArea: "pe", defaultCredits: 1, recommendedGrade: 9, notes: null },
  { title: "Career Preparedness", subjectArea: "career_prep", defaultCredits: 1, recommendedGrade: 9, notes: "Includes Financial Literacy" },
  { title: "Health Education", subjectArea: "health", defaultCredits: 0.5, recommendedGrade: 10, notes: "Semester course" },
  // CTE / World Languages / Arts
  { title: "Spanish I", subjectArea: "cte_lang_arts", defaultCredits: 1, recommendedGrade: 9, notes: null },
  { title: "Spanish II", subjectArea: "cte_lang_arts", defaultCredits: 1, recommendedGrade: 10, notes: null },
  { title: "Visual Arts I", subjectArea: "cte_lang_arts", defaultCredits: 1, recommendedGrade: 10, notes: null },
  { title: "Computer Science Foundations", subjectArea: "cte_lang_arts", defaultCredits: 1, recommendedGrade: 11, notes: "Counts toward CCR indicator / Class of 2032 CS mandate" },
  // Electives
  { title: "Personal Finance", subjectArea: "electives", defaultCredits: 0.5, recommendedGrade: 11, notes: null },
  { title: "Public Speaking / Speech", subjectArea: "electives", defaultCredits: 0.5, recommendedGrade: 11, notes: null },
  { title: "Bible / Worldview Studies", subjectArea: "electives", defaultCredits: 1, recommendedGrade: 12, notes: null },
  { title: "Dual Enrollment Elective", subjectArea: "electives", defaultCredits: 1, recommendedGrade: 12, notes: "College course taken during high school" },
];

export type PoolCourse = {
  id: string;
  title: string;
  subjectArea: SubjectAreaKey;
  defaultCredits: number;
  recommendedGrade: PlanGradeLevel | null;
  notes: string | null;
};

export type PlannedCourse = {
  id: string;
  poolCourseId: string | null;
  courseId?: string | null;
  title: string;
  subjectArea: SubjectAreaKey;
  gradeLevel: PlanGradeLevel;
  credits: number;
  honorsLevel?: HonorsLevel;
  status: PlannedCourseStatus;
  notes: string | null;
  sortOrder: number;
  linkedCourseTitle?: string | null;
  linkedGradePercent?: number | null;
  linkedLetter?: string | null;
  linkedCompletedLessons?: number;
  linkedTotalLessons?: number;
};

export type PlannerLinkedCourseOption = {
  id: string;
  title: string;
  credits: number;
  gradePercent: number | null;
  letter: string | null;
  completedLessons: number;
  totalLessons: number;
  status: string;
};

export type HighSchoolPlanRecord = {
  id: string;
  studentUserId: string;
  trackName: string;
  graduationYear: number | null;
  serviceHoursTarget?: number | null;
  subjectTargets: SubjectTargets;
  milestones: PlanMilestone[];
  plannedCourses: PlannedCourse[];
  updatedAt: string;
};

export type SubjectCreditSummary = {
  key: SubjectAreaKey;
  label: string;
  shortLabel: string;
  alabamaNote: string;
  target: number;
  completed: number;
  inProgress: number;
  planned: number;
  total: number;
  remaining: number;
  met: boolean;
};

export type PlanCreditSummary = {
  subjects: SubjectCreditSummary[];
  totalTarget: number;
  totalCompleted: number;
  totalInProgress: number;
  totalPlanned: number;
  totalCredits: number;
  totalRemaining: number;
  allRequirementsMet: boolean;
  creditsByGrade: Record<PlanGradeLevel, number>;
};

export function isSubjectAreaKey(value: string): value is SubjectAreaKey {
  return (SUBJECT_AREA_KEYS as readonly string[]).includes(value);
}

export function isPlanGradeLevel(value: number): value is PlanGradeLevel {
  return (PLAN_GRADE_LEVELS as readonly number[]).includes(value);
}

export function isPlannedCourseStatus(value: string): value is PlannedCourseStatus {
  return (PLANNED_COURSE_STATUSES as readonly string[]).includes(value);
}

export function getSubjectAreaMeta(key: SubjectAreaKey) {
  return SUBJECT_AREAS.find((s) => s.key === key) ?? SUBJECT_AREAS[SUBJECT_AREAS.length - 1];
}

export function roundCredits(value: number): number {
  return Math.round(value * 100) / 100;
}

export function defaultSubjectTargets(
  preset: TrackPresetKey = "alabama_option_a",
): SubjectTargets {
  return { ...ALABAMA_TRACK_PRESETS[preset].targets };
}

export function defaultMilestones(): PlanMilestone[] {
  return DEFAULT_ALABAMA_MILESTONES.map((m) => ({ ...m }));
}

export function parseSubjectTargets(json: string | null | undefined): SubjectTargets {
  const fallback = defaultSubjectTargets("alabama_option_a");
  if (!json) return fallback;
  try {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    const result: SubjectTargets = { ...fallback };
    for (const key of SUBJECT_AREA_KEYS) {
      const raw = parsed[key];
      if (typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 20) {
        result[key] = roundCredits(raw);
      }
    }
    return result;
  } catch {
    return fallback;
  }
}

export function parseMilestones(json: string | null | undefined): PlanMilestone[] {
  if (!json) return defaultMilestones();
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!Array.isArray(parsed)) return defaultMilestones();
    return parsed
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === "object" && item !== null,
      )
      .map((item, idx) => ({
        id:
          typeof item.id === "string" && item.id.trim().length > 0
            ? item.id.trim()
            : `milestone-${idx + 1}`,
        label:
          typeof item.label === "string" && item.label.trim().length > 0
            ? item.label.trim()
            : "Milestone",
        category:
          typeof item.category === "string" ? item.category.trim() : "General",
        completed: Boolean(item.completed),
        notes: typeof item.notes === "string" ? item.notes : "",
      }));
  } catch {
    return defaultMilestones();
  }
}

export function summarizePlanCredits(
  plannedCourses: readonly Pick<
    PlannedCourse,
    "subjectArea" | "gradeLevel" | "credits" | "status"
  >[],
  subjectTargets: SubjectTargets,
): PlanCreditSummary {
  const creditsByGrade: Record<PlanGradeLevel, number> = {
    8: 0,
    9: 0,
    10: 0,
    11: 0,
    12: 0,
  };

  const buckets = new Map<
    SubjectAreaKey,
    { completed: number; inProgress: number; planned: number }
  >();
  for (const key of SUBJECT_AREA_KEYS) {
    buckets.set(key, { completed: 0, inProgress: 0, planned: 0 });
  }

  for (const course of plannedCourses) {
    const credits = Number.isFinite(course.credits) && course.credits > 0 ? course.credits : 0;
    const bucket = buckets.get(course.subjectArea) ?? buckets.get("electives")!;
    if (course.status === "completed") {
      bucket.completed += credits;
    } else if (course.status === "in_progress") {
      bucket.inProgress += credits;
    } else {
      bucket.planned += credits;
    }
    if (isPlanGradeLevel(course.gradeLevel)) {
      creditsByGrade[course.gradeLevel] = roundCredits(
        creditsByGrade[course.gradeLevel] + credits,
      );
    }
  }

  let totalTarget = 0;
  let totalCompleted = 0;
  let totalInProgress = 0;
  let totalPlanned = 0;
  let allSubjectsMet = true;

  const subjects: SubjectCreditSummary[] = SUBJECT_AREAS.map((area) => {
    const bucket = buckets.get(area.key)!;
    const completed = roundCredits(bucket.completed);
    const inProgress = roundCredits(bucket.inProgress);
    const planned = roundCredits(bucket.planned);
    const total = roundCredits(completed + inProgress + planned);
    const target = roundCredits(subjectTargets[area.key] ?? 0);
    const remaining = roundCredits(Math.max(0, target - total));
    const met = total >= target;
    if (!met) allSubjectsMet = false;

    totalTarget += target;
    totalCompleted += completed;
    totalInProgress += inProgress;
    totalPlanned += planned;

    return {
      key: area.key,
      label: area.label,
      shortLabel: area.shortLabel,
      alabamaNote: area.alabamaNote,
      target,
      completed,
      inProgress,
      planned,
      total,
      remaining,
      met,
    };
  });

  const roundedTarget = roundCredits(totalTarget);
  const roundedCompleted = roundCredits(totalCompleted);
  const roundedInProgress = roundCredits(totalInProgress);
  const roundedPlanned = roundCredits(totalPlanned);
  const totalCredits = roundCredits(
    roundedCompleted + roundedInProgress + roundedPlanned,
  );
  const totalRemaining = roundCredits(Math.max(0, roundedTarget - totalCredits));

  return {
    subjects,
    totalTarget: roundedTarget,
    totalCompleted: roundedCompleted,
    totalInProgress: roundedInProgress,
    totalPlanned: roundedPlanned,
    totalCredits,
    totalRemaining,
    allRequirementsMet: allSubjectsMet && totalCredits >= roundedTarget,
    creditsByGrade,
  };
}

export function nextCourseStatus(
  current: PlannedCourseStatus,
): PlannedCourseStatus {
  if (current === "planned") return "in_progress";
  if (current === "in_progress") return "completed";
  return "planned";
}

export function gradeLevelLabel(grade: PlanGradeLevel): string {
  if (grade === 8) return "8th Grade (Prior HS Credit)";
  return `${grade}th Grade`;
}
