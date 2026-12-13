import { describe, expect, it } from "vitest";
import { canGrantRetake } from "@/domain/assignments";

describe("canGrantRetake", () => {
  it("allows OnlineAssessment", () => {
    expect(canGrantRetake("OnlineAssessment")).toBe(true);
  });

  it("denies other flows", () => {
    expect(canGrantRetake("EcontentTask")).toBe(false);
    expect(canGrantRetake("Other")).toBe(false);
  });
});
