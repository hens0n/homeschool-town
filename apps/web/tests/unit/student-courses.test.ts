import { describe, expect, it } from "vitest";

/** Pure filter used conceptually by listCoursesForStudent scoping. */
function coursesForStudent<T extends { studentUserId: string }>(
  rows: T[],
  studentUserId: string,
): T[] {
  return rows.filter((row) => row.studentUserId === studentUserId);
}

describe("coursesForStudent", () => {
  it("keeps only the student's courses", () => {
    const rows = [
      { id: "a", studentUserId: "s1", title: "Geometry" },
      { id: "b", studentUserId: "s2", title: "Math" },
    ];
    expect(coursesForStudent(rows, "s1").map((r) => r.id)).toEqual(["a"]);
  });
});
