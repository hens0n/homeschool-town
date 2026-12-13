import { addDays, formatISODate, parseISODate } from "./calendar";

export type ReschedulableLesson = {
  id: string;
  courseId: string;
  dueDate: string;
  incomplete: boolean;
  skipped: boolean;
};

export type LessonDateUpdate = {
  lessonId: string;
  dueDate: string;
};

const MS_PER_DAY = 86_400_000;

export function daysBetweenISO(fromIso: string, toIso: string): number {
  const from = parseISODate(fromIso);
  const to = parseISODate(toIso);
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

export function shiftISODate(iso: string, deltaDays: number): string {
  return formatISODate(addDays(parseISODate(iso), deltaDays));
}

export function computeShiftCourseLessons(
  lessons: ReschedulableLesson[],
  startDate: string,
  destinationDate: string,
): LessonDateUpdate[] {
  const delta = daysBetweenISO(startDate, destinationDate);
  if (delta === 0) return [];
  return lessons
    .filter((lesson) => lesson.dueDate >= startDate)
    .map((lesson) => ({
      lessonId: lesson.id,
      dueDate: shiftISODate(lesson.dueDate, delta),
    }));
}

export function computeCatchUpLateLessons(
  lessons: ReschedulableLesson[],
  targetDate: string,
): LessonDateUpdate[] {
  const byCourse = new Map<string, ReschedulableLesson[]>();
  for (const lesson of lessons) {
    const list = byCourse.get(lesson.courseId) ?? [];
    list.push(lesson);
    byCourse.set(lesson.courseId, list);
  }

  const updates: LessonDateUpdate[] = [];
  for (const courseLessons of byCourse.values()) {
    const lateDates = courseLessons
      .filter((l) => l.incomplete && !l.skipped && l.dueDate < targetDate)
      .map((l) => l.dueDate)
      .sort();
    const earliestLate = lateDates[0];
    if (!earliestLate) continue;

    const delta = daysBetweenISO(earliestLate, targetDate);
    if (delta <= 0) continue;

    for (const lesson of courseLessons) {
      if (
        lesson.incomplete &&
        !lesson.skipped &&
        lesson.dueDate >= earliestLate
      ) {
        updates.push({
          lessonId: lesson.id,
          dueDate: shiftISODate(lesson.dueDate, delta),
        });
      }
    }
  }
  return updates;
}

export function computeShiftCompletedEarly(
  lessons: ReschedulableLesson[],
  targetDate: string,
): LessonDateUpdate[] {
  const byCourse = new Map<string, ReschedulableLesson[]>();
  for (const lesson of lessons) {
    const list = byCourse.get(lesson.courseId) ?? [];
    list.push(lesson);
    byCourse.set(lesson.courseId, list);
  }

  const updates: LessonDateUpdate[] = [];
  for (const courseLessons of byCourse.values()) {
    const activeDates = courseLessons
      .filter((l) => l.incomplete && !l.skipped)
      .map((l) => l.dueDate)
      .sort();
    const earliest = activeDates[0];
    if (!earliest || earliest <= targetDate) continue;

    const delta = daysBetweenISO(earliest, targetDate);
    for (const lesson of courseLessons) {
      if (lesson.incomplete && !lesson.skipped && lesson.dueDate >= earliest) {
        updates.push({
          lessonId: lesson.id,
          dueDate: shiftISODate(lesson.dueDate, delta),
        });
      }
    }
  }
  return updates;
}

export function computeShiftToNonSchoolDay(
  lessons: ReschedulableLesson[],
  fromDate: string,
  toDate: string,
): LessonDateUpdate[] {
  const delta = daysBetweenISO(fromDate, toDate);
  if (delta === 0) return [];

  if (delta > 0) {
    return lessons
      .filter((lesson) => lesson.dueDate === fromDate)
      .map((lesson) => ({
        lessonId: lesson.id,
        dueDate: toDate,
      }));
  }

  return lessons
    .filter((lesson) => lesson.dueDate >= fromDate)
    .map((lesson) => ({
      lessonId: lesson.id,
      dueDate: shiftISODate(lesson.dueDate, delta),
    }));
}
