export const EXAM_TYPES = [
  { key: "sat", label: "SAT", defaultMax: 1600, group: "sat_family" },
  { key: "psat_nmsqt", label: "PSAT / NMSQT", defaultMax: 1520, group: "sat_family" },
  { key: "psat_10", label: "PSAT 10", defaultMax: 1520, group: "sat_family" },
  { key: "psat_8_9", label: "PSAT 8/9", defaultMax: 1440, group: "sat_family" },
  { key: "act", label: "ACT", defaultMax: 36, group: "act" },
  { key: "clt", label: "CLT", defaultMax: 120, group: "clt" },
  { key: "ap", label: "AP Exam", defaultMax: 5, group: "ap" },
  { key: "iowa", label: "Iowa Assessments", defaultMax: 100, group: "standardized" },
  { key: "stanford", label: "Stanford 10", defaultMax: 100, group: "standardized" },
  { key: "workkeys", label: "WorkKeys", defaultMax: 7, group: "career" },
  { key: "other", label: "Other Exam", defaultMax: 100, group: "other" },
] as const;

export type ExamTypeKey = (typeof EXAM_TYPES)[number]["key"];

export function isExamTypeKey(value: string): value is ExamTypeKey {
  return EXAM_TYPES.some((e) => e.key === value);
}

export function examTypeMeta(key: string) {
  return EXAM_TYPES.find((e) => e.key === key) ?? EXAM_TYPES[EXAM_TYPES.length - 1];
}

export function examTypeLabel(key: string): string {
  return examTypeMeta(key).label;
}

export type TestSectionScore = {
  name: string;
  score: number;
  maxScore: number;
};

export function parseSectionsJson(raw: string | null | undefined): TestSectionScore[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: TestSectionScore[] = [];
    for (const entry of parsed) {
      if (
        entry &&
        typeof entry === "object" &&
        "name" in entry &&
        "score" in entry &&
        "maxScore" in entry &&
        typeof entry.name === "string" &&
        typeof entry.score === "number" &&
        typeof entry.maxScore === "number" &&
        Number.isFinite(entry.score) &&
        Number.isFinite(entry.maxScore) &&
        entry.maxScore > 0
      ) {
        out.push({
          name: entry.name.trim(),
          score: entry.score,
          maxScore: entry.maxScore,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export const EXTERNAL_RECORD_TYPES = [
  { key: "coop", label: "Co-op" },
  { key: "dual_enrollment", label: "Dual Enrollment" },
  { key: "transfer", label: "Transfer Credit" },
  { key: "online", label: "Online Academy" },
  { key: "dmv_state", label: "State / DMV" },
  { key: "other", label: "Other" },
] as const;

export type ExternalRecordTypeKey = (typeof EXTERNAL_RECORD_TYPES)[number]["key"];

export function externalRecordTypeLabel(key: string): string {
  return (
    EXTERNAL_RECORD_TYPES.find((t) => t.key === key)?.label ?? "Other"
  );
}

export const REVIEWER_ROLE_TYPES = [
  { key: "coop_teacher", label: "Co-op Teacher" },
  { key: "tutor", label: "Tutor" },
  { key: "evaluator", label: "Evaluator" },
] as const;

export type ReviewerRoleTypeKey = (typeof REVIEWER_ROLE_TYPES)[number]["key"];

export function reviewerRoleLabel(key: string): string {
  return REVIEWER_ROLE_TYPES.find((r) => r.key === key)?.label ?? "Reviewer";
}

export const REVIEWER_STATUSES = [
  { key: "invited", label: "Invited" },
  { key: "active", label: "Active" },
  { key: "scheduled", label: "Scheduled" },
  { key: "completed", label: "Completed" },
] as const;

export type ReviewerStatusKey = (typeof REVIEWER_STATUSES)[number]["key"];

export function reviewerStatusLabel(key: string): string {
  return REVIEWER_STATUSES.find((s) => s.key === key)?.label ?? key;
}

export type StandardizedTestSummaryInput = {
  examType: string;
  label: string;
  testDate: string;
  compositeScore: number | null;
  maxScore: number;
  targetScore: number | null;
  percentile: number | null;
};

export function summarizeStandardizedTests(
  tests: ReadonlyArray<StandardizedTestSummaryInput>,
): {
  bestSatFamily: StandardizedTestSummaryInput | null;
  bestAct: StandardizedTestSummaryInput | null;
  apCount: number;
  satGain: number | null;
  satProgression: Array<{
    label: string;
    testDate: string;
    score: number;
    maxScore: number;
    examType: string;
  }>;
  satTargetScore: number | null;
} {
  const satFamily = tests
    .filter(
      (t) =>
        (t.examType === "sat" ||
          t.examType === "psat_nmsqt" ||
          t.examType === "psat_10" ||
          t.examType === "psat_8_9") &&
        t.compositeScore != null,
    )
    .sort((a, b) => a.testDate.localeCompare(b.testDate));

  let bestSatFamily: StandardizedTestSummaryInput | null = null;
  let satTargetScore: number | null = null;
  for (const t of satFamily) {
    if (
      t.compositeScore != null &&
      (!bestSatFamily || t.compositeScore > (bestSatFamily.compositeScore ?? -1))
    ) {
      bestSatFamily = t;
    }
    if (t.targetScore != null && t.targetScore > 0) {
      satTargetScore = t.targetScore;
    }
  }

  const satGain =
    satFamily.length >= 2 &&
    satFamily[0].compositeScore != null &&
    satFamily[satFamily.length - 1].compositeScore != null
      ? Math.round(
          (satFamily[satFamily.length - 1].compositeScore ?? 0) -
            (satFamily[0].compositeScore ?? 0),
        )
      : null;

  const actTests = tests.filter(
    (t) => t.examType === "act" && t.compositeScore != null,
  );
  let bestAct: StandardizedTestSummaryInput | null = null;
  for (const t of actTests) {
    if (
      t.compositeScore != null &&
      (!bestAct || t.compositeScore > (bestAct.compositeScore ?? -1))
    ) {
      bestAct = t;
    }
  }

  const apCount = tests.filter((t) => t.examType === "ap").length;

  return {
    bestSatFamily,
    bestAct,
    apCount,
    satGain,
    satProgression: satFamily.map((t) => ({
      label: t.label,
      testDate: t.testDate,
      score: t.compositeScore ?? 0,
      maxScore: t.maxScore,
      examType: t.examType,
    })),
    satTargetScore,
  };
}

export function sumExternalCredits(
  records: ReadonlyArray<{ credits: number; includeOnTranscript: boolean }>,
): { totalCredits: number; transcriptCredits: number } {
  let total = 0;
  let transcript = 0;
  for (const r of records) {
    const c = Number.isFinite(r.credits) && r.credits > 0 ? r.credits : 0;
    total += c;
    if (r.includeOnTranscript) transcript += c;
  }
  return {
    totalCredits: Math.round(total * 100) / 100,
    transcriptCredits: Math.round(transcript * 100) / 100,
  };
}

export function formatScoreShort(score: number | null, maxScore?: number): string {
  if (score == null) return "—";
  const formatted = Number.isInteger(score) ? String(score) : score.toFixed(1);
  return maxScore != null ? `${formatted} / ${maxScore}` : formatted;
}
