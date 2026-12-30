import { describe, expect, it } from "vitest";
import {
  examTypeLabel,
  examTypeMeta,
  externalRecordTypeLabel,
  formatScoreShort,
  isExamTypeKey,
  parseSectionsJson,
  reviewerRoleLabel,
  reviewerStatusLabel,
  sumExternalCredits,
  summarizeStandardizedTests,
} from "@/domain/standardized-tests";

describe("standardized test exam helpers", () => {
  it("validates exam type keys with isExamTypeKey", () => {
    expect(isExamTypeKey("sat")).toBe(true);
    expect(isExamTypeKey("psat_nmsqt")).toBe(true);
    expect(isExamTypeKey("act")).toBe(true);
    expect(isExamTypeKey("ap")).toBe(true);
    expect(isExamTypeKey("workkeys")).toBe(true);
    expect(isExamTypeKey("unknown_exam")).toBe(false);
    expect(isExamTypeKey("")).toBe(false);
  });

  it("returns matching metadata from examTypeMeta and falls back to other", () => {
    expect(examTypeMeta("sat")).toEqual({
      key: "sat",
      label: "SAT",
      defaultMax: 1600,
      group: "sat_family",
    });
    expect(examTypeMeta("act").defaultMax).toBe(36);
    expect(examTypeMeta("ap").defaultMax).toBe(5);
    expect(examTypeMeta("not_real")).toEqual({
      key: "other",
      label: "Other Exam",
      defaultMax: 100,
      group: "other",
    });
  });

  it("formats domain labels with graceful fallbacks", () => {
    expect(examTypeLabel("psat_10")).toBe("PSAT 10");
    expect(examTypeLabel("invalid")).toBe("Other Exam");

    expect(externalRecordTypeLabel("coop")).toBe("Co-op");
    expect(externalRecordTypeLabel("dual_enrollment")).toBe("Dual Enrollment");
    expect(externalRecordTypeLabel("unknown")).toBe("Other");

    expect(reviewerRoleLabel("coop_teacher")).toBe("Co-op Teacher");
    expect(reviewerRoleLabel("evaluator")).toBe("Evaluator");
    expect(reviewerRoleLabel("unknown")).toBe("Reviewer");

    expect(reviewerStatusLabel("invited")).toBe("Invited");
    expect(reviewerStatusLabel("completed")).toBe("Completed");
    expect(reviewerStatusLabel("custom_status")).toBe("custom_status");
  });
});

describe("parseSectionsJson", () => {
  it("parses valid section arrays and trims section names", () => {
    const raw = JSON.stringify([
      { name: "  Reading & Writing ", score: 690, maxScore: 800 },
      { name: "Math", score: 720, maxScore: 800 },
    ]);
    expect(parseSectionsJson(raw)).toEqual([
      { name: "Reading & Writing", score: 690, maxScore: 800 },
      { name: "Math", score: 720, maxScore: 800 },
    ]);
  });

  it("returns empty array for null, undefined, invalid JSON, or non-arrays", () => {
    expect(parseSectionsJson(null)).toEqual([]);
    expect(parseSectionsJson(undefined)).toEqual([]);
    expect(parseSectionsJson("")).toEqual([]);
    expect(parseSectionsJson("{not json")).toEqual([]);
    expect(parseSectionsJson('{"name":"Math","score":700,"maxScore":800}')).toEqual([]);
    expect(parseSectionsJson("42")).toEqual([]);
  });

  it("filters out entries with zero, negative, or non-finite maxScore or invalid fields", () => {
    const raw = JSON.stringify([
      { name: "Valid", score: 30, maxScore: 36 },
      { name: "ZeroMax", score: 10, maxScore: 0 },
      { name: "NegMax", score: 10, maxScore: -50 },
      { name: "MissingScore", maxScore: 800 },
      { name: "StringScore", score: "700", maxScore: 800 },
      null,
    ]);
    expect(parseSectionsJson(raw)).toEqual([
      { name: "Valid", score: 30, maxScore: 36 },
    ]);
  });
});

describe("summarizeStandardizedTests", () => {
  it("handles empty arrays cleanly", () => {
    expect(summarizeStandardizedTests([])).toEqual({
      bestSatFamily: null,
      bestAct: null,
      apCount: 0,
      satGain: null,
      satProgression: [],
      satTargetScore: null,
    });
  });

  it("computes best SAT/PSAT, chronological progression, gain, target, best ACT, and AP count", () => {
    const result = summarizeStandardizedTests([
      {
        examType: "sat",
        label: "SAT Spring",
        testDate: "2026-05-02",
        compositeScore: 1380,
        maxScore: 1600,
        targetScore: 1450,
        percentile: 92,
      },
      {
        examType: "psat_nmsqt",
        label: "PSAT/NMSQT",
        testDate: "2025-10-15",
        compositeScore: 1210,
        maxScore: 1520,
        targetScore: 1400,
        percentile: 85,
      },
      {
        examType: "sat",
        label: "SAT Fall",
        testDate: "2025-12-06",
        compositeScore: 1300,
        maxScore: 1600,
        targetScore: null,
        percentile: 88,
      },
      {
        examType: "sat",
        label: "Upcoming SAT",
        testDate: "2026-11-07",
        compositeScore: null,
        maxScore: 1600,
        targetScore: 1500,
        percentile: null,
      },
      {
        examType: "act",
        label: "ACT Feb",
        testDate: "2026-02-14",
        compositeScore: 28,
        maxScore: 36,
        targetScore: 32,
        percentile: 88,
      },
      {
        examType: "act",
        label: "ACT June",
        testDate: "2026-06-13",
        compositeScore: 31,
        maxScore: 36,
        targetScore: 32,
        percentile: 95,
      },
      {
        examType: "ap",
        label: "AP Calculus AB",
        testDate: "2026-05-11",
        compositeScore: 5,
        maxScore: 5,
        targetScore: 5,
        percentile: null,
      },
      {
        examType: "ap",
        label: "AP English Lang",
        testDate: "2026-05-13",
        compositeScore: null,
        maxScore: 5,
        targetScore: 4,
        percentile: null,
      },
    ]);

    expect(result.bestSatFamily?.label).toBe("SAT Spring");
    expect(result.bestSatFamily?.compositeScore).toBe(1380);
    expect(result.satGain).toBe(170);
    expect(result.satTargetScore).toBe(1450);
    expect(result.satProgression).toEqual([
      {
        label: "PSAT/NMSQT",
        testDate: "2025-10-15",
        score: 1210,
        maxScore: 1520,
        examType: "psat_nmsqt",
      },
      {
        label: "SAT Fall",
        testDate: "2025-12-06",
        score: 1300,
        maxScore: 1600,
        examType: "sat",
      },
      {
        label: "SAT Spring",
        testDate: "2026-05-02",
        score: 1380,
        maxScore: 1600,
        examType: "sat",
      },
    ]);
    expect(result.bestAct?.label).toBe("ACT June");
    expect(result.bestAct?.compositeScore).toBe(31);
    expect(result.apCount).toBe(2);
  });

  it("returns null satGain when only one scored SAT-family test exists", () => {
    const result = summarizeStandardizedTests([
      {
        examType: "psat_10",
        label: "PSAT 10",
        testDate: "2026-03-10",
        compositeScore: 1120,
        maxScore: 1520,
        targetScore: 1300,
        percentile: 78,
      },
    ]);
    expect(result.satGain).toBeNull();
    expect(result.bestSatFamily?.compositeScore).toBe(1120);
    expect(result.satTargetScore).toBe(1300);
  });
});

describe("sumExternalCredits", () => {
  it("sums total and transcript-included credits with rounding and ignores invalid values", () => {
    expect(
      sumExternalCredits([
        { credits: 1, includeOnTranscript: true },
        { credits: 0.5, includeOnTranscript: true },
        { credits: 0.333, includeOnTranscript: false },
        { credits: -1, includeOnTranscript: true },
        { credits: Number.NaN, includeOnTranscript: true },
        { credits: Number.POSITIVE_INFINITY, includeOnTranscript: false },
      ]),
    ).toEqual({ totalCredits: 1.83, transcriptCredits: 1.5 });
  });

  it("returns zeroes for empty arrays", () => {
    expect(sumExternalCredits([])).toEqual({
      totalCredits: 0,
      transcriptCredits: 0,
    });
  });
});

describe("formatScoreShort", () => {
  it("formats null, integer, and decimal scores with optional maxScore", () => {
    expect(formatScoreShort(null)).toBe("—");
    expect(formatScoreShort(null, 1600)).toBe("—");
    expect(formatScoreShort(1420)).toBe("1420");
    expect(formatScoreShort(1420, 1600)).toBe("1420 / 1600");
    expect(formatScoreShort(29.5)).toBe("29.5");
    expect(formatScoreShort(29.54, 36)).toBe("29.5 / 36");
  });
});
