import { describe, expect, it } from "vitest";
import { parentAssignmentsChromeActions } from "@/domain/assignments";

describe("parentAssignmentsChromeActions", () => {
  it("shows Save and Clear Done Items on Ready for Review", () => {
    expect(parentAssignmentsChromeActions()).toEqual([
      "Save",
      "Clear Done Items",
    ]);
  });
});
