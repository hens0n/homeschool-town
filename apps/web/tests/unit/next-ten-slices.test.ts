import { describe, expect, it } from "vitest";
import { parseCourseDetailTab } from "@/domain/notes";
import { computeReportRange, summarizeReportMetric } from "@/domain/reports";
import {
  canStudentReviewTaking,
  resolveRequiredAssessmentPassword,
} from "@/domain/settings";

describe("settings & assessment review rules", () => {
  it("resolves assessment password source across none, same, and per_student modes", () => {
    expect(
      resolveRequiredAssessmentPassword(
        { assessmentPasswordMode: "none", hasAssessmentPassword: true },
        { hasAssessmentPassword: true },
      ),
    ).toBeNull();

    expect(
      resolveRequiredAssessmentPassword(
        { assessmentPasswordMode: "same", hasAssessmentPassword: true },
        { hasAssessmentPassword: false },
      ),
    ).toBe("parent");

    expect(
      resolveRequiredAssessmentPassword(
        { assessmentPasswordMode: "same", hasAssessmentPassword: false },
        { hasAssessmentPassword: true },
      ),
    ).toBeNull();

    expect(
      resolveRequiredAssessmentPassword(
        { assessmentPasswordMode: "per_student", hasAssessmentPassword: true },
        { hasAssessmentPassword: true },
      ),
    ).toBe("student");

    expect(
      resolveRequiredAssessmentPassword(
        { assessmentPasswordMode: "per_student", hasAssessmentPassword: true },
        { hasAssessmentPassword: false },
      ),
    ).toBeNull();
  });

  it("gates student review state by flow, status, and allowImmediateReview", () => {
    expect(
      canStudentReviewTaking({
        flow: "OnlineAssessment",
        status: "Done",
        allowImmediateReview: false,
      }),
    ).toBe("review");

    expect(
      canStudentReviewTaking({
        flow: "OnlineAssessment",
        status: "Submitted",
        allowImmediateReview: false,
      }),
    ).toBe("pending");

    expect(
      canStudentReviewTaking({
        flow: "OnlineAssessment",
        status: "Submitted",
        allowImmediateReview: true,
      }),
    ).toBe("review");

    expect(
      canStudentReviewTaking({
        flow: "Other",
        status: "Done",
        allowImmediateReview: true,
      }),
    ).toBe("none");
  });
});

describe("course detail tabs", () => {
  it("parses all 5 course detail tabs", () => {
    expect(parseCourseDetailTab(undefined)).toBe("lessons");
    expect(parseCourseDetailTab("notes")).toBe("notes");
    expect(parseCourseDetailTab("teacher")).toBe("teacher");
    expect(parseCourseDetailTab("info")).toBe("info");
    expect(parseCourseDetailTab("resources")).toBe("resources");
  });
});

describe("reports date ranges and video hours", () => {
  it("computes week, day, and custom date ranges", () => {
    const week = computeReportRange({
      mode: "week",
      month: "2026-11",
      date: "2026-11-18",
      todayISO: "2026-11-18",
    });
    expect(week.from).toBe("2026-11-15");
    expect(week.to).toBe("2026-11-21");

    const day = computeReportRange({
      mode: "day",
      month: "2026-11",
      date: "2026-11-18",
      todayISO: "2026-11-18",
    });
    expect(day.from).toBe("2026-11-18");
    expect(day.to).toBe("2026-11-18");

    const custom = computeReportRange({
      mode: "custom",
      month: "2026-11",
      from: "2026-11-20",
      to: "2026-11-10",
      todayISO: "2026-11-18",
    });
    expect(custom.from).toBe("2026-11-10");
    expect(custom.to).toBe("2026-11-20");
  });

  it("summarizes real watch seconds for the Hours metric", () => {
    const summary = summarizeReportMetric(
      "hours",
      [
        {
          id: "l1",
          title: "Lesson 1",
          courseId: "c1",
          courseTitle: "Geometry",
          studentName: "Student",
          dueDate: "2026-11-16",
          progressPercent: 100,
        },
      ],
      [
        {
          lessonId: "l1",
          title: "Lesson 1",
          videoTitle: "Video 1",
          courseId: "c1",
          courseTitle: "Geometry",
          studentName: "Student",
          dueDate: "2026-11-16",
          watchCount: 1,
          watchSeconds: 3900, // 65 minutes = 1:05
          durationSeconds: 3900,
          highestCompletionPct: 100,
        },
      ],
    );
    expect(summary.totalLabel).toBe("1:05");
    expect(summary.courses[0]?.valueLabel).toBe("1:05");
  });
});
