import { describe, expect, it } from "vitest";
import {
  adjacentLessonHrefs,
  courseResumeLessonHref,
  courseWeekLabel,
  courseWeekNumbers,
  lessonDueLine,
  lessonProgressLabel,
  lessonProgressPercent,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";

describe("takingCountsTowardLessonProgress", () => {
  it("counts Done, Skipped, and graded", () => {
    expect(
      takingCountsTowardLessonProgress({ status: "Done", graded: false }),
    ).toBe(true);
    expect(
      takingCountsTowardLessonProgress({ status: "Skipped", graded: false }),
    ).toBe(true);
    expect(
      takingCountsTowardLessonProgress({
        status: "Incomplete",
        graded: true,
      }),
    ).toBe(true);
  });

  it("ignores Incomplete ungraded", () => {
    expect(
      takingCountsTowardLessonProgress({
        status: "Incomplete",
        graded: false,
      }),
    ).toBe(false);
  });
});

describe("lessonProgressPercent", () => {
  it("returns null when no assignments", () => {
    expect(lessonProgressPercent(0, 0)).toBeNull();
  });

  it("rounds percent", () => {
    expect(lessonProgressPercent(1, 3)).toBe(33);
    expect(lessonProgressPercent(2, 2)).toBe(100);
    expect(lessonProgressPercent(0, 1)).toBe(0);
  });
});

describe("courseResumeLessonHref", () => {
  const courseId = "33333333-3333-4333-8333-333333333333";

  it("returns null when there are no lessons", () => {
    expect(courseResumeLessonHref(courseId, [])).toBeNull();
  });

  it("links to the first unfinished lesson", () => {
    expect(
      courseResumeLessonHref(courseId, [
        { id: "l1", progressPercent: 100 },
        { id: "l2", progressPercent: 0 },
        { id: "l3", progressPercent: null },
      ]),
    ).toBe(`/courses/${courseId}/l2`);
  });

  it("treats a lesson with no assignments as unfinished if earlier lessons are finished", () => {
    expect(
      courseResumeLessonHref(courseId, [
        { id: "l1", progressPercent: 100 },
        { id: "l2", progressPercent: null },
      ]),
    ).toBe(`/courses/${courseId}/l2`);
  });

  it("falls back to the first lesson when every lesson is finished", () => {
    expect(
      courseResumeLessonHref(courseId, [
        { id: "l1", progressPercent: 100 },
        { id: "l2", progressPercent: 100 },
      ]),
    ).toBe(`/courses/${courseId}/l1`);
  });
});

describe("courseWeekLabel", () => {
  it("formats Course Week current of total", () => {
    expect(courseWeekLabel(2, 3)).toBe("Course Week 2 of 3");
    expect(courseWeekLabel(16, 39)).toBe("Course Week 16 of 39");
  });
});

describe("courseWeekNumbers", () => {
  it("returns null when there are no lessons", () => {
    expect(courseWeekNumbers([])).toBeNull();
  });

  it("uses the first unfinished lesson as the current week", () => {
    expect(
      courseWeekNumbers([
        { progressPercent: 100 },
        { progressPercent: 0 },
        { progressPercent: null },
      ]),
    ).toEqual({ current: 2, total: 3 });
  });

  it("uses the last week when every lesson is finished", () => {
    expect(
      courseWeekNumbers([
        { progressPercent: 100 },
        { progressPercent: 100 },
      ]),
    ).toEqual({ current: 2, total: 2 });
  });
});

describe("adjacentLessonHrefs", () => {
  const courseId = "33333333-3333-4333-8333-333333333333";
  const lessons = [{ id: "l1" }, { id: "l2" }, { id: "l3" }];

  it("links the middle lesson both ways", () => {
    expect(adjacentLessonHrefs(courseId, lessons, "l2")).toEqual({
      previousHref: `/courses/${courseId}/l1`,
      nextHref: `/courses/${courseId}/l3`,
    });
  });

  it("omits Previous on the first lesson and Next on the last", () => {
    expect(adjacentLessonHrefs(courseId, lessons, "l1").previousHref).toBeNull();
    expect(adjacentLessonHrefs(courseId, lessons, "l3").nextHref).toBeNull();
  });
});

describe("lessonProgressLabel", () => {
  it("formats the lesson progress percent", () => {
    expect(lessonProgressLabel(100)).toBe("Lesson Progress 100%");
    expect(lessonProgressLabel(0)).toBe("Lesson Progress 0%");
    expect(lessonProgressLabel(null)).toBe("Lesson Progress —");
  });
});

describe("lessonDueLine", () => {
  it("joins the due label and short date", () => {
    expect(lessonDueLine("Day 1", "2026-11-16")).toBe("Day 1, Nov 16");
    expect(lessonDueLine("Day 2", null)).toBe("Day 2");
    expect(lessonDueLine(null, "2026-11-17")).toBe("Nov 17");
    expect(lessonDueLine(null, null)).toBeNull();
  });
});
