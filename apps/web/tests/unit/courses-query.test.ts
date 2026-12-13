import { describe, expect, it } from "vitest";
import { sortLessonsByOrder } from "@/domain/courses";

describe("sortLessonsByOrder", () => {
  it("orders by sortOrder ascending", () => {
    const rows = [
      { id: "b", title: "B", sortOrder: 2, dueLabel: "Day 2" },
      { id: "a", title: "A", sortOrder: 1, dueLabel: "Day 1" },
      { id: "c", title: "C", sortOrder: 3, dueLabel: null },
    ];
    expect(sortLessonsByOrder(rows).map((r) => r.id)).toEqual(["a", "b", "c"]);
  });
});
