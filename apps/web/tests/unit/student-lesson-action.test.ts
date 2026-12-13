import { describe, expect, it } from "vitest";
import { studentLessonAssignmentAction } from "@/domain/assignments";

describe("studentLessonAssignmentAction", () => {
  it("returns Start Task for Incomplete OnlineAssessment", () => {
    expect(
      studentLessonAssignmentAction({
        flow: "OnlineAssessment",
        takingId: "55555555-5555-4555-8555-555555555555",
        status: "Incomplete",
      }),
    ).toEqual({
      href: "/assessment/take/55555555-5555-4555-8555-555555555555",
      label: "Start Task",
    });
  });

  it("returns undefined when not Incomplete", () => {
    expect(
      studentLessonAssignmentAction({
        flow: "OnlineAssessment",
        takingId: "55555555-5555-4555-8555-555555555555",
        status: "Done",
      }),
    ).toBeUndefined();
  });
});
