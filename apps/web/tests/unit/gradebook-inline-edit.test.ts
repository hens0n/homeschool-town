import { describe, expect, it } from "vitest";
import {
  canInlineEditGradebookRow,
  collectGradebookInlineUpdates,
} from "@/domain/gradebook";

describe("gradebook inline grade editing", () => {
  it("allows inline editing only on non-skipped rows with positive possible points", () => {
    expect(
      canInlineEditGradebookRow({ status: "Done", pointsPossible: 5 }),
    ).toBe(true);
    expect(
      canInlineEditGradebookRow({ status: "Submitted", pointsPossible: 6 }),
    ).toBe(true);
    expect(
      canInlineEditGradebookRow({ status: "Skipped", pointsPossible: 5 }),
    ).toBe(false);
    expect(
      canInlineEditGradebookRow({ status: "Done", pointsPossible: null }),
    ).toBe(false);
    expect(
      canInlineEditGradebookRow({ status: "Done", pointsPossible: 0 }),
    ).toBe(false);
  });

  it("collects only modified valid numeric drafts", () => {
    const rows = [
      {
        id: "t1",
        graded: true,
        status: "Done",
        pointsEarned: 4,
        pointsPossible: 5,
      },
      {
        id: "t2",
        graded: false,
        status: "Submitted",
        pointsEarned: null,
        pointsPossible: 6,
      },
      {
        id: "t3",
        graded: false,
        status: "Skipped",
        pointsEarned: null,
        pointsPossible: 4,
      },
    ];

    expect(
      collectGradebookInlineUpdates(rows, {
        t1: "4", // unchanged
        t2: "5", // newly graded
        t3: "3", // skipped -> ignored
      }),
    ).toEqual([{ takingId: "t2", pointsEarned: 5 }]);

    expect(
      collectGradebookInlineUpdates(rows, {
        t1: "5",
        t2: "",
      }),
    ).toEqual([{ takingId: "t1", pointsEarned: 5 }]);

    expect(
      collectGradebookInlineUpdates(rows, {
        t1: "-1",
        t2: "abc",
      }),
    ).toEqual([]);
  });
});
