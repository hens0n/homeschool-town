import { describe, expect, it } from "vitest";
import { lessonAssignmentAction } from "@/domain/assignments";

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
