import { describe, expect, it } from "vitest";
import {
  gradebookCsv,
  gradebookCsvFilename,
} from "@/domain/gradebook";

describe("gradebookCsv", () => {
  it("writes graded and ungraded rows", () => {
    const csv = gradebookCsv([
      {
        title: "Geometry Quiz (Graded)",
        status: "Done",
        graded: true,
        pointsEarned: 4,
        pointsPossible: 5,
      },
      {
        title: 'Quiz, "hard"',
        status: "Submitted",
        graded: false,
        pointsEarned: null,
        pointsPossible: 10,
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).trim().split("\n");
    expect(lines[0]).toBe(
      "Assignment,Status,Points Earned,Possible Points,Percentage,Grade",
    );
    expect(lines[1]).toBe("Geometry Quiz (Graded),Graded,4,5,80,80% B");
    expect(lines[2]).toBe('"Quiz, ""hard""",Submitted,,10,,');
  });
});

describe("gradebookCsvFilename", () => {
  it("uses course and student", () => {
    expect(gradebookCsvFilename("Geometry", "Student User")).toBe(
      "Geometry-Student User.csv",
    );
  });
});
