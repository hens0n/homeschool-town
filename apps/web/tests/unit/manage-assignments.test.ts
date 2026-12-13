import { describe, expect, it } from "vitest";
import { gradebookManageActions } from "@/domain/manage-assignments";

describe("gradebookManageActions", () => {
  it("returns Manage Assignments when not managing", () => {
    expect(gradebookManageActions(false)).toEqual(["Manage Assignments"]);
  });

  it("returns Save and Cancel when managing", () => {
    expect(gradebookManageActions(true)).toEqual(["Save", "Cancel"]);
  });
});