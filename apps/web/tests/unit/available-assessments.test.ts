import { describe, expect, it } from "vitest";
import {
  availableAssessmentActionLabel,
  availableAssessmentCourses,
  emptyAvailableAssessmentsMessage,
  filterAvailableAssessments,
} from "@/domain/available-assessments";

describe("emptyAvailableAssessmentsMessage", () => {
  it("uses the same copy for an empty list and a search with no match", () => {
    expect(emptyAvailableAssessmentsMessage()).toBe(
      "No available assessments.",
    );
  });
});

describe("availableAssessmentActionLabel", () => {
  it("labels the available assessment link Start Task", () => {
    expect(availableAssessmentActionLabel()).toBe("Start Task");
  });
});

describe("availableAssessmentCourses", () => {
  it("returns unique sorted course titles", () => {
    expect(
      availableAssessmentCourses([
        { courseTitle: "Geometry" },
        { courseTitle: "Algebra" },
        { courseTitle: "Geometry" },
      ]),
    ).toEqual(["Algebra", "Geometry"]);
    expect(availableAssessmentCourses([])).toEqual([]);
  });
});

describe("filterAvailableAssessments", () => {
  const rows = [
    { title: "Geometry Quiz (Available)", courseTitle: "Geometry" },
    { title: "Algebra Quiz (Available)", courseTitle: "Algebra" },
  ];

  it("filters by course and keeps all rows when course is blank", () => {
    expect(filterAvailableAssessments(rows, "", "")).toEqual(rows);
    expect(filterAvailableAssessments(rows, "", "Geometry")).toEqual([rows[0]]);
  });

  it("combines course filter with title search", () => {
    expect(filterAvailableAssessments(rows, "available", "Algebra")).toEqual([
      rows[1],
    ]);
    expect(filterAvailableAssessments(rows, "algebra", "Geometry")).toEqual([]);
  });
});
