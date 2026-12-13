import { describe, expect, it } from "vitest";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  DEFAULT_GRADE_WEIGHT_CATEGORIES,
  emptyGradebookTabMessage,
  filterGradebookByTitle,
  formatCourseGrade,
  formatCurrentGrade,
  formatGradeDisplayLabel,
  formatGradeWeightsSummary,
  formatGradebookDate,
  formatPossiblePoints,
  formatTakingScore,
  gradebookOverviewHeading,
  inferWeightCategory,
  parentCourseGradebookHref,
  parentCourseGradebookLabel,
  parseGradeDisplay,
  parseWeightCategories,
  studentCourseGradebookHref,
  studentCourseGradebookLabel,
  studentGradebookBackLabel,
  studentGradebookOverviewHeading,
  letterForPercent,
  reportPeriods,
  validateGradeSettings,
} from "@/domain/gradebook";

describe("computeCurrentGrade", () => {
  it("returns null when no scores or zero possible", () => {
    expect(computeCurrentGrade([])).toBeNull();
    expect(computeCurrentGrade([{ earned: 0, possible: 0 }])).toBeNull();
  });

  it("rounds percent from earned over possible", () => {
    expect(computeCurrentGrade([{ earned: 4, possible: 5 }])).toBe(80);
    expect(
      computeCurrentGrade([
        { earned: 4, possible: 5 },
        { earned: 1, possible: 1 },
      ]),
    ).toBe(83);
  });
});

describe("letterForPercent", () => {
  it("uses 10-point bands", () => {
    expect(letterForPercent(100)).toBe("A");
    expect(letterForPercent(90)).toBe("A");
    expect(letterForPercent(89)).toBe("B");
    expect(letterForPercent(80)).toBe("B");
    expect(letterForPercent(79)).toBe("C");
    expect(letterForPercent(70)).toBe("C");
    expect(letterForPercent(69)).toBe("D");
    expect(letterForPercent(60)).toBe("D");
    expect(letterForPercent(59)).toBe("F");
    expect(letterForPercent(0)).toBe("F");
  });
});

describe("formatTakingScore", () => {
  it("appends the letter to a graded score", () => {
    expect(
      formatTakingScore({
        graded: true,
        pointsEarned: 4,
        pointsPossible: 5,
      }),
    ).toBe("4 / 5 · 80% B");
  });

  it("leaves an ungraded score as an em dash", () => {
    expect(
      formatTakingScore({
        graded: false,
        pointsEarned: null,
        pointsPossible: 10,
      }),
    ).toBe("—");
  });

  it("omits a letter when possible points are zero", () => {
    expect(
      formatTakingScore({
        graded: true,
        pointsEarned: 0,
        pointsPossible: 0,
      }),
    ).toBe("0 / 0");
  });
});

describe("formatPossiblePoints", () => {
  it("shows possible points on an ungraded row", () => {
    expect(
      formatPossiblePoints({ graded: false, pointsPossible: 6 }),
    ).toBe("6");
  });

  it("hides a separate possible-points value once the row is graded", () => {
    expect(formatPossiblePoints({ graded: true, pointsPossible: 5 })).toBeNull();
  });

  it("hides possible points on a skipped row", () => {
    expect(
      formatPossiblePoints({
        graded: false,
        status: "Skipped",
        pointsPossible: 0,
      }),
    ).toBeNull();
  });
});

describe("formatGradebookDate", () => {
  it("formats a lesson due date as a short month and day", () => {
    expect(formatGradebookDate("2026-11-16")).toBe("Nov 16");
  });

  it("uses an em dash when the lesson has no due date", () => {
    expect(formatGradebookDate(null)).toBe("—");
  });
});

describe("emptyGradebookTabMessage", () => {
  it("returns the empty gradebook message", () => {
    expect(emptyGradebookTabMessage()).toBe("No Assignments Found");
  });
});

describe("filterGradebookByTitle", () => {
  const rows = [
    { title: "Geometry Quiz (Answered)" },
    { title: "Geometry Quiz (Available)" },
  ];

  it("keeps rows whose title contains the query", () => {
    expect(filterGradebookByTitle(rows, "Available")).toEqual([
      { title: "Geometry Quiz (Available)" },
    ]);
  });

  it("returns every row when the query is blank", () => {
    expect(filterGradebookByTitle(rows, "  ")).toEqual(rows);
  });
});

describe("reportPeriods", () => {
  it("lists the two fixture semesters and nothing to edit", () => {
    expect(reportPeriods()).toEqual([
      "Semester 1 Period Aug 03 2026–Dec 18 2026",
      "Semester 2 Period Dec 19 2026–May 14 2027",
    ]);
  });
});

describe("studentGradebookOverviewHeading", () => {
  it("names the student overview My Gradebook", () => {
    expect(studentGradebookOverviewHeading()).toBe("My Gradebook");
  });
});

describe("studentGradebookBackLabel", () => {
  it("labels the student course page back link", () => {
    expect(studentGradebookBackLabel()).toBe("Back to My Gradebook");
  });
});

describe("studentCourseGradebookLabel", () => {
  it("names the link from a student course to its gradebook", () => {
    expect(studentCourseGradebookLabel()).toBe("Course Gradebook");
    expect(
      studentCourseGradebookHref("33333333-3333-4333-8333-333333333333"),
    ).toBe("/student/gradebook/33333333-3333-4333-8333-333333333333");
  });
});

describe("parentCourseGradebookLabel", () => {
  it("names the link from a parent course to its gradebook", () => {
    expect(parentCourseGradebookLabel()).toBe("Gradebook");
    expect(
      parentCourseGradebookHref("33333333-3333-4333-8333-333333333333"),
    ).toBe("/gradebook/33333333-3333-4333-8333-333333333333");
  });
});

describe("gradebookOverviewHeading", () => {
  it("names the selected student, or Gradebook for All Students", () => {
    expect(gradebookOverviewHeading(null)).toBe("Gradebook");
    expect(gradebookOverviewHeading("Student User")).toBe(
      "Student User's Gradebook",
    );
    expect(gradebookOverviewHeading("Student Two")).toBe(
      "Student Two's Gradebook",
    );
  });
});

describe("formatCourseGrade", () => {
  it("labels the course page Your Grade", () => {
    expect(formatCourseGrade(80)).toBe("Your Grade: 80% B");
    expect(formatCourseGrade(null)).toBe("Your Grade: —");
  });
});

describe("formatCurrentGrade", () => {
  it("formats percent with letter, or em dash", () => {
    expect(formatCurrentGrade(80)).toBe("80% B");
    expect(formatCurrentGrade(80, "7-point")).toBe("80% C");
    expect(formatCurrentGrade(null)).toBe("—");
  });
});

describe("letterForPercent 7-point scale", () => {
  it("uses 7-point bands (93/85/77/70)", () => {
    expect(letterForPercent(93, "7-point")).toBe("A");
    expect(letterForPercent(92, "7-point")).toBe("B");
    expect(letterForPercent(85, "7-point")).toBe("B");
    expect(letterForPercent(84, "7-point")).toBe("C");
    expect(letterForPercent(77, "7-point")).toBe("C");
    expect(letterForPercent(76, "7-point")).toBe("D");
    expect(letterForPercent(70, "7-point")).toBe("D");
    expect(letterForPercent(69, "7-point")).toBe("F");
  });
});

describe("weighted computeCurrentGrade", () => {
  it("computes weighted average across active categories", () => {
    // Test: 50/100 (50%) with weight 40, Quiz: 100/100 (100%) with weight 25
    // Active weight = 65 -> (50*40 + 100*25) / 65 = 4500 / 65 = 69.23 -> 69
    expect(
      computeCurrentGrade(
        [
          { earned: 50, possible: 100, category: "Test" },
          { earned: 100, possible: 100, category: "Quiz" },
        ],
        {
          useGradeWeights: true,
          weightCategories: DEFAULT_GRADE_WEIGHT_CATEGORIES,
        },
      ),
    ).toBe(69);
  });

  it("computes unweighted grade when useGradeWeights is false", () => {
    expect(
      computeCurrentGrade(
        [
          { earned: 50, possible: 100, category: "Test" },
          { earned: 100, possible: 100, category: "Quiz" },
        ],
        {
          useGradeWeights: false,
          weightCategories: DEFAULT_GRADE_WEIGHT_CATEGORIES,
        },
      ),
    ).toBe(75);
  });

  it("falls back to unweighted when only 0%-weight categories have scores", () => {
    expect(
      computeCurrentGrade([{ earned: 8, possible: 10, category: "Other" }], {
        useGradeWeights: true,
        weightCategories: DEFAULT_GRADE_WEIGHT_CATEGORIES,
      }),
    ).toBe(80);
  });
});

describe("grade settings helpers", () => {
  it("infers weight categories from assignment titles", () => {
    expect(inferWeightCategory("Unit 2 Cumulative Review")).toBe(
      "Cumulative Review",
    );
    expect(inferWeightCategory("Chapter 3 Chapter Review")).toBe(
      "Chapter Review",
    );
    expect(inferWeightCategory("Geometry Quiz (Answered)")).toBe("Quiz");
    expect(inferWeightCategory("Chapter 1 Test")).toBe("Test");
    expect(inferWeightCategory("Lesson 4 Worktext")).toBe("Worktext");
    expect(inferWeightCategory("Reading Log")).toBe("Other");
  });

  it("parses weight categories JSON and falls back to defaults", () => {
    expect(parseWeightCategories(null)).toEqual(DEFAULT_GRADE_WEIGHT_CATEGORIES);
    expect(parseWeightCategories("invalid")).toEqual(
      DEFAULT_GRADE_WEIGHT_CATEGORIES,
    );
    expect(
      parseWeightCategories(
        JSON.stringify([
          { name: "Exams", weight: 70 },
          { name: "Homework", weight: 30 },
        ]),
      ),
    ).toEqual([
      { name: "Exams", weight: 70 },
      { name: "Homework", weight: 30 },
    ]);
  });

  it("validates weighted and unweighted grade settings", () => {
    expect(validateGradeSettings(DEFAULT_COURSE_GRADE_SETTINGS)).toEqual({
      ok: true,
    });

    expect(
      validateGradeSettings({
        ...DEFAULT_COURSE_GRADE_SETTINGS,
        weightCategories: [
          { name: "Test", weight: 60 },
          { name: "Quiz", weight: 50 },
        ],
      }),
    ).toEqual({ ok: false, error: "Weights must total 100%" });

    expect(
      validateGradeSettings({
        ...DEFAULT_COURSE_GRADE_SETTINGS,
        useGradeWeights: false,
        weightCategories: [{ name: "Test", weight: 60 }],
      }),
    ).toEqual({ ok: true });

    expect(
      validateGradeSettings({
        ...DEFAULT_COURSE_GRADE_SETTINGS,
        weightCategories: [
          { name: "Test", weight: 50 },
          { name: "test", weight: 50 },
        ],
      }),
    ).toEqual({ ok: false, error: "Duplicate weight category: test" });
  });

  it("formats grade weights summary and grade display label", () => {
    expect(formatGradeWeightsSummary(DEFAULT_COURSE_GRADE_SETTINGS)).toBe(
      "Cumulative Review 15% · Chapter Review 10% · Worktext 10% · Test 40% · Quiz 25%",
    );
    expect(
      formatGradeWeightsSummary({
        useGradeWeights: false,
        weightCategories: DEFAULT_GRADE_WEIGHT_CATEGORIES,
      }),
    ).toBe("Unweighted");
    expect(parseGradeDisplay("report_period")).toBe("report_period");
    expect(parseGradeDisplay("other")).toBe("cumulative");
    expect(formatGradeDisplayLabel("cumulative")).toBe("Cumulative");
    expect(formatGradeDisplayLabel("report_period")).toBe("Report Period");
  });
});
