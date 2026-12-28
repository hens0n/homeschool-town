import { letterForPercent } from "./gradebook";
import {
  honorsBonusPoints,
  type HonorsLevel,
  type PlanGradeLevel,
} from "./high-school-planner";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export type TranscriptCourseInput = {
  id: string;
  title: string;
  credits: number;
  gradePercent: number | null;
  gradeScale?: string;
};

export type TranscriptCourseRow = {
  id: string;
  title: string;
  credits: number;
  creditsEarned: number;
  gradePercent: number | null;
  letter: string | null;
  gpaPoints: number | null;
};

export type TranscriptSummary = {
  courses: TranscriptCourseRow[];
  totalCreditsEarned: number;
  cumulativeGpa: number | null;
};

export function gpaPointsForLetter(letter: string): number {
  switch (letter) {
    case "A":
      return 4;
    case "B":
      return 3;
    case "C":
      return 2;
    case "D":
      return 1;
    default:
      return 0;
  }
}

export function computeTranscriptSummary(
  courses: TranscriptCourseInput[],
): TranscriptSummary {
  let totalCreditsEarned = 0;
  let weightedPoints = 0;
  let gpaCredits = 0;

  const rows: TranscriptCourseRow[] = courses.map((course) => {
    if (course.gradePercent == null) {
      return {
        id: course.id,
        title: course.title,
        credits: course.credits,
        creditsEarned: 0,
        gradePercent: null,
        letter: null,
        gpaPoints: null,
      };
    }

    const letter = letterForPercent(course.gradePercent, course.gradeScale);
    const gpaPoints = gpaPointsForLetter(letter);
    const creditsEarned = letter === "F" ? 0 : course.credits;

    totalCreditsEarned += creditsEarned;
    weightedPoints += gpaPoints * course.credits;
    gpaCredits += course.credits;

    return {
      id: course.id,
      title: course.title,
      credits: course.credits,
      creditsEarned,
      gradePercent: course.gradePercent,
      letter,
      gpaPoints,
    };
  });

  const cumulativeGpa =
    gpaCredits > 0 ? Math.round((weightedPoints / gpaCredits) * 100) / 100 : null;

  return {
    courses: rows,
    totalCreditsEarned: Math.round(totalCreditsEarned * 100) / 100,
    cumulativeGpa,
  };
}

export function transcriptHref(input: {
  studentId: string;
  schoolName: string;
  startDate: string;
  endDate: string;
}): string | null {
  const school = input.schoolName.trim();
  if (!school || !input.studentId) return null;
  if (!ISO_DATE.test(input.startDate) || !ISO_DATE.test(input.endDate)) {
    return null;
  }
  if (input.startDate > input.endDate) return null;

  const params = new URLSearchParams({
    student: input.studentId,
    school,
    start: input.startDate,
    end: input.endDate,
  });
  return `/profile/transcript?${params.toString()}`;
}

export function plannerTranscriptHref(input: {
  studentId: string;
  schoolName: string;
}): string | null {
  const school = input.schoolName.trim();
  if (!school || !input.studentId) return null;
  const params = new URLSearchParams({
    student: input.studentId,
    school,
    mode: "planner",
  });
  return `/profile/transcript?${params.toString()}`;
}

export type FourYearCourseInput = {
  id: string;
  title: string;
  subjectArea: string;
  gradeLevel: PlanGradeLevel;
  credits: number;
  honorsLevel: HonorsLevel;
  status: string;
  gradePercent: number | null;
  gradeScale?: string;
};

export type FourYearCourseRow = {
  id: string;
  title: string;
  subjectArea: string;
  gradeLevel: PlanGradeLevel;
  credits: number;
  creditsEarned: number;
  honorsLevel: HonorsLevel;
  status: string;
  gradePercent: number | null;
  letter: string | null;
  unweightedPoints: number | null;
  weightedPoints: number | null;
};

export type FourYearGradeSection = {
  gradeLevel: PlanGradeLevel;
  courses: FourYearCourseRow[];
  creditsEarned: number;
  creditsPlanned: number;
  unweightedGpa: number | null;
  weightedGpa: number | null;
};

export type FourYearTranscriptSummary = {
  sections: FourYearGradeSection[];
  totalCreditsEarned: number;
  totalCreditsPlanned: number;
  cumulativeUnweightedGpa: number | null;
  cumulativeWeightedGpa: number | null;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeFourYearTranscriptSummary(
  courses: FourYearCourseInput[],
): FourYearTranscriptSummary {
  const rowsByGrade = new Map<PlanGradeLevel, FourYearCourseRow[]>();
  let totalCreditsEarned = 0;
  let totalCreditsPlanned = 0;
  let totalUnweightedWeightedSum = 0;
  let totalWeightedSum = 0;
  let totalGpaCredits = 0;

  for (const course of courses) {
    totalCreditsPlanned += course.credits;
    let letter: string | null = null;
    let unweightedPoints: number | null = null;
    let weightedPoints: number | null = null;
    let creditsEarned = 0;

    if (course.gradePercent != null) {
      letter = letterForPercent(course.gradePercent, course.gradeScale);
      unweightedPoints = gpaPointsForLetter(letter);
      weightedPoints =
        letter === "F"
          ? 0
          : round2(unweightedPoints + honorsBonusPoints(course.honorsLevel));
      creditsEarned = letter === "F" ? 0 : course.credits;

      totalCreditsEarned += creditsEarned;
      totalUnweightedWeightedSum += unweightedPoints * course.credits;
      totalWeightedSum += weightedPoints * course.credits;
      totalGpaCredits += course.credits;
    } else if (course.status === "completed") {
      creditsEarned = course.credits;
      totalCreditsEarned += creditsEarned;
    }

    const row: FourYearCourseRow = {
      id: course.id,
      title: course.title,
      subjectArea: course.subjectArea,
      gradeLevel: course.gradeLevel,
      credits: course.credits,
      creditsEarned,
      honorsLevel: course.honorsLevel,
      status: course.status,
      gradePercent: course.gradePercent,
      letter,
      unweightedPoints,
      weightedPoints,
    };

    const existing = rowsByGrade.get(course.gradeLevel) ?? [];
    existing.push(row);
    rowsByGrade.set(course.gradeLevel, existing);
  }

  const gradeLevels = ([8, 9, 10, 11, 12] as PlanGradeLevel[]).filter((g) =>
    rowsByGrade.has(g),
  );

  const sections: FourYearGradeSection[] = gradeLevels.map((gradeLevel) => {
    const gradeCourses = rowsByGrade.get(gradeLevel) ?? [];
    let yearEarned = 0;
    let yearPlanned = 0;
    let yearUw = 0;
    let yearW = 0;
    let yearGpaCredits = 0;

    for (const c of gradeCourses) {
      yearPlanned += c.credits;
      yearEarned += c.creditsEarned;
      if (c.unweightedPoints != null && c.weightedPoints != null) {
        yearUw += c.unweightedPoints * c.credits;
        yearW += c.weightedPoints * c.credits;
        yearGpaCredits += c.credits;
      }
    }

    return {
      gradeLevel,
      courses: gradeCourses,
      creditsEarned: round2(yearEarned),
      creditsPlanned: round2(yearPlanned),
      unweightedGpa: yearGpaCredits > 0 ? round2(yearUw / yearGpaCredits) : null,
      weightedGpa: yearGpaCredits > 0 ? round2(yearW / yearGpaCredits) : null,
    };
  });

  return {
    sections,
    totalCreditsEarned: round2(totalCreditsEarned),
    totalCreditsPlanned: round2(totalCreditsPlanned),
    cumulativeUnweightedGpa:
      totalGpaCredits > 0 ? round2(totalUnweightedWeightedSum / totalGpaCredits) : null,
    cumulativeWeightedGpa:
      totalGpaCredits > 0 ? round2(totalWeightedSum / totalGpaCredits) : null,
  };
}
