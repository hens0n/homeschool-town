import { describe, expect, it } from "vitest";
import {
  computeCatchUpLateLessons,
  computeShiftCompletedEarly,
  computeShiftCourseLessons,
  computeShiftToNonSchoolDay,
  daysBetweenISO,
  shiftISODate,
  type ReschedulableLesson,
} from "@/domain/calendar-reschedule";

const SAMPLE: ReschedulableLesson[] = [
  {
    id: "l1",
    courseId: "c1",
    dueDate: "2026-11-16",
    incomplete: true,
    skipped: false,
  },
  {
    id: "l2",
    courseId: "c1",
    dueDate: "2026-11-17",
    incomplete: true,
    skipped: false,
  },
  {
    id: "l3",
    courseId: "c1",
    dueDate: "2026-11-18",
    incomplete: false,
    skipped: true,
  },
];

describe("calendar reschedule domain", () => {
  it("computes days between ISO dates and shifts dates", () => {
    expect(daysBetweenISO("2026-11-16", "2026-11-19")).toBe(3);
    expect(daysBetweenISO("2026-11-19", "2026-11-16")).toBe(-3);
    expect(shiftISODate("2026-11-16", 1)).toBe("2026-11-17");
    expect(shiftISODate("2026-11-30", 1)).toBe("2026-12-01");
  });

  it("shifts course lessons from startDate to destinationDate", () => {
    expect(
      computeShiftCourseLessons(SAMPLE, "2026-11-17", "2026-11-20"),
    ).toEqual([
      { lessonId: "l2", dueDate: "2026-11-20" },
      { lessonId: "l3", dueDate: "2026-11-21" },
    ]);
    expect(
      computeShiftCourseLessons(SAMPLE, "2026-11-17", "2026-11-17"),
    ).toEqual([]);
  });

  it("catches up late incomplete lessons to targetDate while skipping skipped/done lessons", () => {
    expect(computeCatchUpLateLessons(SAMPLE, "2026-11-19")).toEqual([
      { lessonId: "l1", dueDate: "2026-11-19" },
      { lessonId: "l2", dueDate: "2026-11-20" },
    ]);
    expect(computeCatchUpLateLessons(SAMPLE, "2026-11-16")).toEqual([]);
  });

  it("shifts future incomplete lessons earlier to targetDate", () => {
    expect(computeShiftCompletedEarly(SAMPLE, "2026-11-14")).toEqual([
      { lessonId: "l1", dueDate: "2026-11-14" },
      { lessonId: "l2", dueDate: "2026-11-15" },
    ]);
    expect(computeShiftCompletedEarly(SAMPLE, "2026-11-16")).toEqual([]);
  });

  it("shifts to a non-school day: forward moves only that day, backward shifts following lessons", () => {
    expect(
      computeShiftToNonSchoolDay(SAMPLE, "2026-11-16", "2026-11-21"),
    ).toEqual([{ lessonId: "l1", dueDate: "2026-11-21" }]);

    expect(
      computeShiftToNonSchoolDay(SAMPLE, "2026-11-17", "2026-11-15"),
    ).toEqual([
      { lessonId: "l2", dueDate: "2026-11-15" },
      { lessonId: "l3", dueDate: "2026-11-16" },
    ]);
  });
});
