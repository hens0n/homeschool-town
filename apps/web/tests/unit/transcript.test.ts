import { describe, expect, it } from "vitest";
import {
  computeTranscriptSummary,
  gpaPointsForLetter,
  transcriptHref,
} from "@/domain/transcript";

describe("transcript domain", () => {
  it("maps letter grades to 4.0 GPA scale", () => {
    expect(gpaPointsForLetter("A")).toBe(4);
    expect(gpaPointsForLetter("B")).toBe(3);
    expect(gpaPointsForLetter("C")).toBe(2);
    expect(gpaPointsForLetter("D")).toBe(1);
    expect(gpaPointsForLetter("F")).toBe(0);
  });

  it("computes weighted cumulative GPA and earned credits", () => {
    const summary = computeTranscriptSummary([
      { id: "c1", title: "Geometry", credits: 1, gradePercent: 95 },
      { id: "c2", title: "History", credits: 0.5, gradePercent: 84 },
      { id: "c3", title: "Art", credits: 0.5, gradePercent: null },
      { id: "c4", title: "Latin", credits: 1, gradePercent: 52 },
    ]);

    expect(summary.courses[0]).toMatchObject({
      letter: "A",
      gpaPoints: 4,
      creditsEarned: 1,
    });
    expect(summary.courses[1]).toMatchObject({
      letter: "B",
      gpaPoints: 3,
      creditsEarned: 0.5,
    });
    expect(summary.courses[2]).toMatchObject({
      letter: null,
      gpaPoints: null,
      creditsEarned: 0,
    });
    expect(summary.courses[3]).toMatchObject({
      letter: "F",
      gpaPoints: 0,
      creditsEarned: 0,
    });
    // Earned credits: 1 + 0.5 (Art ungraded, Latin failed)
    expect(summary.totalCreditsEarned).toBe(1.5);
    // Weighted GPA: (4*1 + 3*0.5 + 0*1) / (1 + 0.5 + 1) = 5.5 / 2.5 = 2.2
    expect(summary.cumulativeGpa).toBe(2.2);
  });

  it("returns null GPA when no courses are graded", () => {
    const summary = computeTranscriptSummary([
      { id: "c1", title: "Geometry", credits: 1, gradePercent: null },
    ]);
    expect(summary.totalCreditsEarned).toBe(0);
    expect(summary.cumulativeGpa).toBeNull();
  });

  it("builds transcript href only when all required fields are valid", () => {
    expect(
      transcriptHref({
        studentId: "s1",
        schoolName: "  Oak Academy ",
        startDate: "2026-08-01",
        endDate: "2026-12-31",
      }),
    ).toBe(
      "/profile/transcript?student=s1&school=Oak+Academy&start=2026-08-01&end=2026-12-31",
    );

    expect(
      transcriptHref({
        studentId: "",
        schoolName: "Oak Academy",
        startDate: "2026-08-01",
        endDate: "2026-12-31",
      }),
    ).toBeNull();

    expect(
      transcriptHref({
        studentId: "s1",
        schoolName: "Oak Academy",
        startDate: "2026-12-31",
        endDate: "2026-08-01",
      }),
    ).toBeNull();
  });
});
