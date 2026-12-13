import { letterForPercent } from "./gradebook";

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
