import { describe, expect, it } from "vitest";
import {
  courseProgressOverviewRow,
  emptyUpcomingLessonsMessage,
  selectUpcomingLessons,
} from "@/domain/dashboard";

describe("courseProgressOverviewRow", () => {
  it("shows course week and current grade for Geometry", () => {
    expect(
      courseProgressOverviewRow({
        id: "33333333-3333-4333-8333-333333333333",
        title: "Geometry",
        studentName: "Student User",
        lessons: [
          { progressPercent: 100 },
          { progressPercent: 0 },
          { progressPercent: null },
        ],
        gradePercent: 80,
      }),
    ).toEqual({
      id: "33333333-3333-4333-8333-333333333333",
      title: "Geometry",
      studentName: "Student User",
      href: "/courses/33333333-3333-4333-8333-333333333333",
      weekLabel: "Course Week 2 of 3",
      gradeLabel: "80% B",
    });
  });

  it("uses an em dash when the course has no graded work", () => {
    expect(
      courseProgressOverviewRow({
        id: "course-2",
        title: "Algebra",
        studentName: "Student Two",
        lessons: [{ progressPercent: null }],
        gradePercent: null,
      }).gradeLabel,
    ).toBe("—");
  });

  it("supports a student course href prefix", () => {
    expect(
      courseProgressOverviewRow({
        id: "33333333-3333-4333-8333-333333333333",
        title: "Geometry",
        studentName: "Student User",
        lessons: [{ progressPercent: 100 }],
        gradePercent: 80,
        hrefPrefix: "/student/courses",
      }).href,
    ).toBe("/student/courses/33333333-3333-4333-8333-333333333333");
  });
});

describe("selectUpcomingLessons", () => {
  const today = "2026-12-06";

  it("keeps unfinished lessons due today or later", () => {
    const lessons = [
      { id: "past", dueDate: "2026-11-16", progressPercent: 0 },
      { id: "today", dueDate: "2026-12-06", progressPercent: 0 },
      { id: "later", dueDate: "2026-12-10", progressPercent: null },
      { id: "done", dueDate: "2026-12-10", progressPercent: 100 },
      { id: "undated", dueDate: null, progressPercent: 0 },
    ];
    expect(selectUpcomingLessons(lessons, today).map((row) => row.id)).toEqual([
      "today",
      "later",
    ]);
  });

  it("names the empty upcoming list", () => {
    expect(emptyUpcomingLessonsMessage()).toBe("No upcoming lessons");
  });
});
