import { describe, expect, it } from "vitest";
import {
  formatDurationMinutes,
  formatReportMonthRange,
  monthDateRange,
  parseReportMetric,
  parseReportMonth,
  parseReportTab,
  shiftReportMonth,
  summarizeReportMetric,
  type ReportLessonRow,
} from "@/domain/reports";

const SAMPLE_LESSONS: ReportLessonRow[] = [
  {
    id: "l-1",
    title: "Lesson 1",
    courseId: "c-geo",
    courseTitle: "Geometry",
    studentName: "Student User",
    dueDate: "2026-11-16",
    progressPercent: 100,
  },
  {
    id: "l-2",
    title: "Lesson 2",
    courseId: "c-geo",
    courseTitle: "Geometry",
    studentName: "Student User",
    dueDate: "2026-11-17",
    progressPercent: 0,
  },
  {
    id: "l-3",
    title: "Lesson 1 — Expressions",
    courseId: "c-alg",
    courseTitle: "Algebra",
    studentName: "Student Two",
    dueDate: "2026-11-16",
    progressPercent: 0,
  },
];

describe("reports domain helpers", () => {
  it("parses tab, metric, and month params with safe fallbacks", () => {
    expect(parseReportTab(undefined)).toBe("lessons");
    expect(parseReportTab("assignments")).toBe("assignments");
    expect(parseReportTab("videos")).toBe("videos");
    expect(parseReportTab("invalid")).toBe("lessons");

    expect(parseReportMetric(undefined)).toBe("lessons");
    expect(parseReportMetric("days")).toBe("days");
    expect(parseReportMetric("hours")).toBe("hours");
    expect(parseReportMetric("other")).toBe("lessons");

    expect(parseReportMonth("2026-11", "2026-12-09")).toBe("2026-11");
    expect(parseReportMonth("bad", "2026-12-09")).toBe("2026-12");
    expect(parseReportMonth(undefined, "2026-12-09")).toBe("2026-12");
  });

  it("computes month date ranges, shifts months, and formats range label", () => {
    expect(monthDateRange("2026-11")).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
    expect(monthDateRange("2024-02")).toEqual({
      from: "2024-02-01",
      to: "2024-02-29",
    });
    expect(shiftReportMonth("2026-12", -1)).toBe("2026-11");
    expect(shiftReportMonth("2026-12", 1)).toBe("2027-01");
    expect(formatReportMonthRange("2026-11")).toBe("Nov 01–30, 2026");
    expect(formatDurationMinutes(952)).toBe("15:52");
  });

  it("summarizes lessons, days, and hours metrics across courses", () => {
    expect(summarizeReportMetric("lessons", SAMPLE_LESSONS)).toEqual({
      totalLabel: "3 lessons",
      courses: [
        { courseId: "c-alg", courseTitle: "Algebra", valueLabel: "1 lesson" },
        { courseId: "c-geo", courseTitle: "Geometry", valueLabel: "2 lessons" },
      ],
    });

    expect(summarizeReportMetric("days", SAMPLE_LESSONS)).toEqual({
      totalLabel: "2 days",
      courses: [
        { courseId: "c-alg", courseTitle: "Algebra", valueLabel: "1 day" },
        { courseId: "c-geo", courseTitle: "Geometry", valueLabel: "2 days" },
      ],
    });

    expect(summarizeReportMetric("hours", SAMPLE_LESSONS)).toEqual({
      totalLabel: "0:00",
      courses: [
        { courseId: "c-alg", courseTitle: "Algebra", valueLabel: "0:00" },
        { courseId: "c-geo", courseTitle: "Geometry", valueLabel: "0:00" },
      ],
    });
  });
});
