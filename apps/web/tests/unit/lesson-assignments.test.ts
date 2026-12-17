import { describe, expect, it } from "vitest";
import {
  combineDurationSeconds,
  displayGradebookTitle,
  formatExpectedDuration,
  isTakingCompleted,
  lessonAssignmentAction,
  splitDurationSeconds,
} from "@/domain/assignments";
import {
  effectiveTakingDate,
  takingInReportPeriod,
} from "@/domain/gradebook";

describe("lessonAssignmentAction", () => {
  it("returns Review link for ungraded gradeable taking", () => {
    expect(
      lessonAssignmentAction({
        flow: "OnlineAssessment",
        takingId: "11111111-1111-4111-8111-111111111111",
        status: "Done",
        graded: false,
      }),
    ).toEqual({
      href: "/assessment/review/11111111-1111-4111-8111-111111111111",
      label: "Review",
    });
  });

  it("returns undefined when no taking", () => {
    expect(
      lessonAssignmentAction({
        flow: "OnlineAssessment",
        takingId: null,
        status: null,
        graded: null,
      }),
    ).toBeUndefined();
  });

  it("returns undefined for non-gradeable flow", () => {
    expect(
      lessonAssignmentAction({
        flow: "Other",
        takingId: "11111111-1111-4111-8111-111111111111",
        status: "Done",
        graded: false,
      }),
    ).toBeUndefined();
  });
});

describe("expected duration helpers", () => {
  it("splits and formats total seconds cleanly", () => {
    expect(splitDurationSeconds(800)).toEqual({ minutes: "13", seconds: "20" });
    expect(splitDurationSeconds(0)).toEqual({ minutes: "0", seconds: "0" });
    expect(splitDurationSeconds(null)).toEqual({ minutes: "", seconds: "" });

    expect(formatExpectedDuration(800)).toBe("13m 20s");
    expect(formatExpectedDuration(300)).toBe("5m");
    expect(formatExpectedDuration(45)).toBe("45s");
    expect(formatExpectedDuration(null)).toBeNull();
  });

  it("combines minutes and seconds and rejects out-of-range values", () => {
    expect(combineDurationSeconds("", "")).toEqual({ ok: true, value: null });
    expect(combineDurationSeconds("13", "20")).toEqual({
      ok: true,
      value: 800,
    });
    expect(combineDurationSeconds("5", "")).toEqual({ ok: true, value: 300 });
    expect(combineDurationSeconds("", "45")).toEqual({ ok: true, value: 45 });
    expect(combineDurationSeconds("1", "60").ok).toBe(false);
    expect(combineDurationSeconds("-1", "10").ok).toBe(false);
    expect(combineDurationSeconds("1.5", "0").ok).toBe(false);
  });
});

describe("gradebook title and completion date helpers", () => {
  it("prefers non-empty gradebookTitle over title", () => {
    expect(displayGradebookTitle("Watch Video 081.", "Video 81")).toBe(
      "Video 81",
    );
    expect(displayGradebookTitle("Watch Video 081.", "   ")).toBe(
      "Watch Video 081.",
    );
    expect(displayGradebookTitle("Watch Video 081.", null)).toBe(
      "Watch Video 081.",
    );
  });

  it("recognizes completed takings", () => {
    expect(isTakingCompleted("Done", false)).toBe(true);
    expect(isTakingCompleted("Submitted", false)).toBe(true);
    expect(isTakingCompleted("Incomplete", true)).toBe(true);
    expect(isTakingCompleted("Incomplete", false)).toBe(false);
    expect(isTakingCompleted("Skipped", false)).toBe(false);
    expect(isTakingCompleted(null, false)).toBe(false);
  });

  it("prefers completedDate over dueDate for report period filtering", () => {
    const s2 = { startDate: "2026-12-19", endDate: "2027-05-14" };
    expect(
      takingInReportPeriod(effectiveTakingDate("2027-01-10", "2026-11-16"), s2),
    ).toBe(true);
    expect(
      takingInReportPeriod(effectiveTakingDate(null, "2026-11-16"), s2),
    ).toBe(false);
  });
});
