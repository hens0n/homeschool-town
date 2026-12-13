import { describe, expect, it } from "vitest";
import {
  buildParentAlerts,
  countLateLessons,
  countReadyForReviewFromAlerts,
  emptyAlertsMessage,
  formatLateLessonsLabel,
} from "@/domain/alerts";

describe("countLateLessons", () => {
  it("counts unfinished lessons due before today", () => {
    const lessons = [
      { dueDate: "2026-11-16", progressPercent: 100 }, // finished
      { dueDate: "2026-11-17", progressPercent: 0 }, // late
      { dueDate: "2026-11-18", progressPercent: null }, // late (no assignments done)
      { dueDate: "2026-12-09", progressPercent: 0 }, // today, not late
      { dueDate: "2026-12-10", progressPercent: 0 }, // future, not late
      { dueDate: null, progressPercent: 0 }, // undated, not late
    ];
    expect(countLateLessons(lessons, "2026-12-09")).toBe(2);
  });
});

describe("buildParentAlerts", () => {
  it("orders REVIEW alerts before LATE alerts with singular/plural copy and destinations", () => {
    const alerts = buildParentAlerts([
      {
        studentId: "s1",
        studentName: "Student User",
        readyForReviewCount: 1,
        lateLessonCount: 2,
      },
      {
        studentId: "s2",
        studentName: "Student Two",
        readyForReviewCount: 3,
        lateLessonCount: 1,
      },
    ]);

    expect(alerts).toEqual([
      {
        id: "review-s1",
        kind: "REVIEW",
        studentId: "s1",
        studentName: "Student User",
        count: 1,
        panelMessage: "1 item from Student User ready for review",
        pageMessage: "Student User has 1 assignment ready for review.",
        viewHref: "/assignments?student=s1",
      },
      {
        id: "review-s2",
        kind: "REVIEW",
        studentId: "s2",
        studentName: "Student Two",
        count: 3,
        panelMessage: "3 items from Student Two ready for review",
        pageMessage: "Student Two has 3 assignments ready for review.",
        viewHref: "/assignments?student=s2",
      },
      {
        id: "late-s1",
        kind: "LATE",
        studentId: "s1",
        studentName: "Student User",
        count: 2,
        panelMessage: "2 late lessons for Student User",
        pageMessage: "Student User has 2 late lessons.",
        viewHref: "/dashboard?student=s1",
      },
      {
        id: "late-s2",
        kind: "LATE",
        studentId: "s2",
        studentName: "Student Two",
        count: 1,
        panelMessage: "1 late lesson for Student Two",
        pageMessage: "Student Two has 1 late lesson.",
        viewHref: "/dashboard?student=s2",
      },
    ]);
  });

  it("omits students with zero counts and exposes empty state copy", () => {
    expect(
      buildParentAlerts([
        {
          studentId: "s1",
          studentName: "Student User",
          readyForReviewCount: 0,
          lateLessonCount: 0,
        },
      ]),
    ).toEqual([]);
    expect(emptyAlertsMessage()).toBe("No alerts");
  });

  it("sums REVIEW alerts for the Assignments nav badge and formats late lesson labels", () => {
    const alerts = buildParentAlerts([
      {
        studentId: "s1",
        studentName: "Student User",
        readyForReviewCount: 1,
        lateLessonCount: 2,
      },
      {
        studentId: "s2",
        studentName: "Student Two",
        readyForReviewCount: 3,
        lateLessonCount: 1,
      },
    ]);
    expect(countReadyForReviewFromAlerts(alerts)).toBe(4);
    expect(countReadyForReviewFromAlerts([])).toBe(0);

    expect(formatLateLessonsLabel(0)).toBeNull();
    expect(formatLateLessonsLabel(1)).toBe("1 late lesson");
    expect(formatLateLessonsLabel(2)).toBe("2 late lessons");
  });
});
