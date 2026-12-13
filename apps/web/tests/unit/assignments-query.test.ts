import { describe, expect, it } from "vitest";
import {
  assignmentEditLessonHref,
  canSkipAssignmentRow,
  canUnskipAssignmentRow,
  emptyAssignmentsTabMessage,
  emptySkipGradebookHref,
  emptySkipGradebookLabel,
  studentTakingMatchesAllAssignmentsTab,
  takingActionLabel,
  takingMatchesTab,
} from "@/domain/assignments";

describe("takingMatchesTab", () => {
  const reviewQueueFixture = {
    readyForReview: true,
    status: "Submitted",
    graded: false,
  };

  const doneUngradedFixture = {
    readyForReview: true,
    status: "Done",
    graded: false,
  };

  const skippedFixture = {
    readyForReview: false,
    status: "Skipped",
    graded: false,
  };

  const completedFixture = {
    readyForReview: false,
    status: "Done",
    graded: true,
  };

  it("ready_for_review includes answered, ungraded review queue items", () => {
    expect(takingMatchesTab(reviewQueueFixture, "ready_for_review")).toBe(
      true,
    );
    expect(takingMatchesTab(skippedFixture, "ready_for_review")).toBe(false);
    expect(takingMatchesTab(completedFixture, "ready_for_review")).toBe(false);
  });

  it("skipped tab matches only Skipped status", () => {
    expect(takingMatchesTab(reviewQueueFixture, "skipped")).toBe(false);
    expect(takingMatchesTab(skippedFixture, "skipped")).toBe(true);
    expect(takingMatchesTab(completedFixture, "skipped")).toBe(false);
  });

  it("completed tab matches Done or graded items", () => {
    expect(takingMatchesTab(reviewQueueFixture, "completed")).toBe(false);
    expect(takingMatchesTab(doneUngradedFixture, "completed")).toBe(false);
    expect(takingMatchesTab(skippedFixture, "completed")).toBe(false);
    expect(takingMatchesTab(completedFixture, "completed")).toBe(true);
    expect(
      takingMatchesTab(
        { readyForReview: true, status: "Done", graded: true },
        "completed",
      ),
    ).toBe(true);
  });

  it("future and late tabs match incomplete due dates relative to today", () => {
    const today = "2026-12-05";
    const late = {
      readyForReview: false,
      status: "Incomplete",
      graded: false,
      dueDate: "2026-11-16",
    };
    const future = {
      readyForReview: false,
      status: "Incomplete",
      graded: false,
      dueDate: "2026-12-10",
    };
    expect(takingMatchesTab(late, "late", today)).toBe(true);
    expect(takingMatchesTab(future, "late", today)).toBe(false);
    expect(takingMatchesTab(future, "future", today)).toBe(true);
    expect(takingMatchesTab(late, "future", today)).toBe(false);
    expect(takingMatchesTab(skippedFixture, "late", today)).toBe(false);
    expect(takingMatchesTab(completedFixture, "future", today)).toBe(false);
  });
});

describe("takingActionLabel", () => {
  it("uses Review for skipped or ungraded takings", () => {
    expect(takingActionLabel({ status: "Skipped", graded: false })).toBe(
      "Review",
    );
    expect(takingActionLabel({ status: "Done", graded: false })).toBe("Review");
  });

  it("uses Grade when already graded", () => {
    expect(takingActionLabel({ status: "Done", graded: true })).toBe("Grade");
  });
});

describe("emptyAssignmentsTabMessage", () => {
  it("uses No Assignments Found for empty tabs", () => {
    expect(emptyAssignmentsTabMessage()).toBe("No Assignments Found");
  });
});

describe("emptySkipGradebookLink", () => {
  it("labels and links the course gradebook from empty-skip review", () => {
    const courseId = "33333333-3333-4333-8333-333333333333";
    expect(emptySkipGradebookLabel()).toBe("Gradebook");
    expect(emptySkipGradebookHref(courseId)).toBe(`/gradebook/${courseId}`);
  });
});

describe("parent assignment row actions", () => {
  const courseId = "33333333-3333-4333-8333-333333333333";
  const lessonId = "44444444-4444-4444-8444-444444444441";

  it("allows Skip and Edit Lesson on ungraded Ready for Review rows only", () => {
    expect(
      canSkipAssignmentRow({
        status: "Done",
        graded: false,
        tab: "ready_for_review",
      }),
    ).toBe(true);
    expect(
      canSkipAssignmentRow({
        status: "Done",
        graded: true,
        tab: "completed",
      }),
    ).toBe(false);
    expect(
      canSkipAssignmentRow({
        status: "Done",
        graded: false,
        tab: "completed",
      }),
    ).toBe(false);
    expect(
      canSkipAssignmentRow({
        status: "Skipped",
        graded: false,
        tab: "skipped",
      }),
    ).toBe(false);

    expect(
      assignmentEditLessonHref({
        courseId,
        lessonId,
        status: "Done",
        graded: false,
        tab: "ready_for_review",
      }),
    ).toBe(`/courses/${courseId}/${lessonId}`);
    expect(
      assignmentEditLessonHref({
        courseId,
        lessonId: null,
        status: "Done",
        graded: false,
        tab: "ready_for_review",
      }),
    ).toBeNull();
    expect(
      assignmentEditLessonHref({
        courseId,
        lessonId,
        status: "Done",
        graded: true,
        tab: "completed",
      }),
    ).toBeNull();
  });

  it("allows Unskip and Edit Lesson on Skipped rows", () => {
    expect(
      canUnskipAssignmentRow({
        status: "Skipped",
        tab: "skipped",
      }),
    ).toBe(true);
    expect(
      canUnskipAssignmentRow({
        status: "Done",
        tab: "ready_for_review",
      }),
    ).toBe(false);
    expect(
      assignmentEditLessonHref({
        courseId,
        lessonId,
        status: "Skipped",
        graded: false,
        tab: "skipped",
      }),
    ).toBe(`/courses/${courseId}/${lessonId}`);
    expect(
      assignmentEditLessonHref({
        courseId,
        lessonId: null,
        status: "Skipped",
        graded: false,
        tab: "skipped",
      }),
    ).toBeNull();
  });
});

describe("studentTakingMatchesAllAssignmentsTab", () => {
  const today = "2026-12-04";
  const graded = { status: "Done", graded: true, dueDate: "2026-11-16" };
  const answered = { status: "Done", graded: false, dueDate: "2026-11-16" };
  const skipped = { status: "Skipped", graded: false, dueDate: "2026-11-16" };
  const late = { status: "Incomplete", graded: false, dueDate: "2026-11-17" };
  const future = { status: "Incomplete", graded: false, dueDate: "2026-12-10" };
  const undated = { status: "Incomplete", graded: false, dueDate: null };

  it("matches completed takings", () => {
    expect(
      studentTakingMatchesAllAssignmentsTab(graded, "completed", today),
    ).toBe(true);
    expect(
      studentTakingMatchesAllAssignmentsTab(answered, "completed", today),
    ).toBe(true);
    expect(
      studentTakingMatchesAllAssignmentsTab(late, "completed", today),
    ).toBe(false);
    expect(
      studentTakingMatchesAllAssignmentsTab(skipped, "completed", today),
    ).toBe(false);
  });

  it("matches late incomplete takings with past due dates", () => {
    expect(studentTakingMatchesAllAssignmentsTab(late, "late", today)).toBe(
      true,
    );
    expect(studentTakingMatchesAllAssignmentsTab(future, "late", today)).toBe(
      false,
    );
    expect(studentTakingMatchesAllAssignmentsTab(undated, "late", today)).toBe(
      false,
    );
    expect(studentTakingMatchesAllAssignmentsTab(graded, "late", today)).toBe(
      false,
    );
    expect(studentTakingMatchesAllAssignmentsTab(skipped, "late", today)).toBe(
      false,
    );
  });

  it("matches future or undated incomplete takings", () => {
    expect(studentTakingMatchesAllAssignmentsTab(future, "future", today)).toBe(
      true,
    );
    expect(
      studentTakingMatchesAllAssignmentsTab(undated, "future", today),
    ).toBe(true);
    expect(studentTakingMatchesAllAssignmentsTab(late, "future", today)).toBe(
      false,
    );
    expect(studentTakingMatchesAllAssignmentsTab(graded, "future", today)).toBe(
      false,
    );
    expect(
      studentTakingMatchesAllAssignmentsTab(skipped, "future", today),
    ).toBe(false);
  });
});