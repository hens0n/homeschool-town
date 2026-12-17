import { describe, expect, it } from "vitest";
import {
  addDaysISO,
  buildStudentSnapshot,
  computeAverageGrade,
  computeCompletionPercent,
  courseProgressOverviewRow,
  emptyUpcomingLessonsMessage,
  formatReadingTime,
  formatShortISODate,
  selectUpcomingEvents,
  selectUpcomingLessons,
  truncateNotePreview,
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
      gradePercent: 80,
      completedLessons: 1,
      totalLessons: 3,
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

describe("dashboard widget helpers", () => {
  it("computes average grade across non-null courses", () => {
    expect(computeAverageGrade([80, 90, null])).toEqual({
      percent: 85,
      label: "85% B",
    });
    expect(computeAverageGrade([null, null])).toEqual({
      percent: null,
      label: "—",
    });
  });

  it("computes clamped completion percentage", () => {
    expect(computeCompletionPercent(0, 0)).toBe(0);
    expect(computeCompletionPercent(1, 3)).toBe(33);
    expect(computeCompletionPercent(5, 4)).toBe(100);
  });

  it("builds a student snapshot with aggregated metrics", () => {
    const snapshot = buildStudentSnapshot({
      studentId: "s-1",
      studentName: "Student User",
      courses: [
        { gradePercent: 80, completedLessons: 2, totalLessons: 4 },
        { gradePercent: 92, completedLessons: 3, totalLessons: 6 },
      ],
      readyForReviewCount: 1,
      lateLessonCount: 2,
    });
    expect(snapshot).toEqual({
      studentId: "s-1",
      studentName: "Student User",
      courseCount: 2,
      completedLessons: 5,
      totalLessons: 10,
      completionPercent: 50,
      averageGradeLabel: "86% B",
      readyForReviewCount: 1,
      lateLessonCount: 2,
      filterHref: "/dashboard?student=s-1",
      profileHref: "/profile/student/s-1",
    });
  });

  it("filters, sorts, and limits upcoming events", () => {
    const events = [
      { id: "past", title: "Old", eventDate: "2026-12-01" },
      { id: "b", title: "Zoo Trip", eventDate: "2026-12-10" },
      { id: "a", title: "Art Club", eventDate: "2026-12-10" },
      { id: "today", title: "Co-op", eventDate: "2026-12-06" },
    ];
    expect(selectUpcomingEvents(events, "2026-12-06", 2).map((e) => e.id)).toEqual([
      "today",
      "a",
    ]);
  });

  it("formats short ISO dates and adds days across month boundaries", () => {
    expect(formatShortISODate("2026-12-15")).toBe("Dec 15");
    expect(formatShortISODate("invalid")).toBe("invalid");
    expect(addDaysISO("2026-12-25", 14)).toBe("2027-01-08");
  });

  it("formats reading time cleanly", () => {
    expect(formatReadingTime(0)).toBe("Not started");
    expect(formatReadingTime(30)).toBe("< 1m read");
    expect(formatReadingTime(900)).toBe("15m read");
    expect(formatReadingTime(3600)).toBe("1h read");
    expect(formatReadingTime(5400)).toBe("1h 30m read");
  });

  it("truncates long note previews on whitespace-normalized text", () => {
    expect(truncateNotePreview("  Short   note  ")).toBe("Short note");
    expect(truncateNotePreview("a".repeat(20), 10)).toBe("aaaaaaaaa…");
  });
});
