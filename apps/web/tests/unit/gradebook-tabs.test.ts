import { describe, expect, it } from "vitest";
import {
  canSkipGradebookTaking,
  gradebookEditLessonHref,
  gradebookLessonHref,
  takingMatchesGradebookTab,
} from "@/domain/assignments";

describe("takingMatchesGradebookTab", () => {
  const graded = { status: "Done", graded: true };
  const ungradedDone = { status: "Done", graded: false };
  const incomplete = { status: "Incomplete", graded: false };
  const skipped = { status: "Skipped", graded: false };

  it("graded tab matches only graded takings", () => {
    expect(takingMatchesGradebookTab(graded, "graded")).toBe(true);
    expect(takingMatchesGradebookTab(ungradedDone, "graded")).toBe(false);
    expect(takingMatchesGradebookTab(incomplete, "graded")).toBe(false);
    expect(takingMatchesGradebookTab(skipped, "graded")).toBe(false);
  });

  it("skipped tab matches only Skipped status", () => {
    expect(takingMatchesGradebookTab(graded, "skipped")).toBe(false);
    expect(takingMatchesGradebookTab(ungradedDone, "skipped")).toBe(false);
    expect(takingMatchesGradebookTab(skipped, "skipped")).toBe(true);
  });

  it("skip is offered on an ungraded row and not on graded or skipped rows", () => {
    expect(canSkipGradebookTaking(ungradedDone)).toBe(true);
    expect(canSkipGradebookTaking(incomplete)).toBe(true);
    expect(canSkipGradebookTaking(graded)).toBe(false);
    expect(canSkipGradebookTaking(skipped)).toBe(false);
  });

  it("links an ungraded row to its lesson and withholds the link otherwise", () => {
    const courseId = "33333333-3333-4333-8333-333333333333";
    const lessonId = "44444444-4444-4444-8444-444444444441";
    expect(
      gradebookEditLessonHref({ ...ungradedDone, courseId, lessonId }),
    ).toBe(`/courses/${courseId}/${lessonId}`);
    expect(
      gradebookEditLessonHref({ ...graded, courseId, lessonId }),
    ).toBeNull();
    expect(
      gradebookEditLessonHref({ ...skipped, courseId, lessonId }),
    ).toBeNull();
    expect(
      gradebookEditLessonHref({ ...ungradedDone, courseId, lessonId: null }),
    ).toBeNull();
  });

  it("links a gradebook title to its lesson, including a graded row", () => {
    const courseId = "33333333-3333-4333-8333-333333333333";
    const lessonId = "44444444-4444-4444-8444-444444444441";
    expect(gradebookLessonHref({ courseId, lessonId })).toBe(
      `/courses/${courseId}/${lessonId}`,
    );
    expect(gradebookLessonHref({ courseId, lessonId: null })).toBeNull();
  });

  it("ungraded tab matches non-skipped ungraded takings", () => {
    expect(takingMatchesGradebookTab(graded, "ungraded")).toBe(false);
    expect(takingMatchesGradebookTab(ungradedDone, "ungraded")).toBe(true);
    expect(takingMatchesGradebookTab(incomplete, "ungraded")).toBe(true);
    expect(takingMatchesGradebookTab(skipped, "ungraded")).toBe(false);
  });
});
