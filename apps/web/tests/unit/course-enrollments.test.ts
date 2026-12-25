import { describe, expect, it } from "vitest";
import {
  partitionCoursesForStudentDeletion,
  planLegacyCourseStudentReassignment,
  resolveEffectiveCourseStudents,
  resolveLessonDueDate,
  selectTakingIdsForSkipChange,
} from "@/domain/courses";

describe("selectTakingIdsForSkipChange", () => {
  const takings = [
    { id: "t-incomplete", status: "Incomplete", graded: false },
    { id: "t-submitted", status: "Submitted", graded: false },
    { id: "t-done", status: "Done", graded: false },
    { id: "t-graded", status: "Submitted", graded: true },
    { id: "t-locked", status: "Locked", graded: false },
    { id: "t-skipped", status: "Skipped", graded: false },
  ];

  it("skips only non-completed, ungraded, unlocked takings", () => {
    expect(selectTakingIdsForSkipChange(takings, true)).toEqual([
      "t-incomplete",
      "t-submitted",
    ]);
  });

  it("unskips only takings currently marked Skipped", () => {
    expect(selectTakingIdsForSkipChange(takings, false)).toEqual(["t-skipped"]);
  });
});

describe("partitionCoursesForStudentDeletion", () => {
  it("protects shared courses and deletes only unshared legacy courses", () => {
    const result = partitionCoursesForStudentDeletion(
      [
        { id: "c-legacy-only", enrollmentStudentIds: [] },
        { id: "c-sole-enrolled", enrollmentStudentIds: ["s1"] },
        { id: "c-shared", enrollmentStudentIds: ["s1", "s2"] },
        { id: "c-reassigned", enrollmentStudentIds: ["s2"] },
      ],
      "s1",
    );

    expect(result).toEqual({
      deleteCourseIds: ["c-legacy-only", "c-sole-enrolled"],
      clearLegacyStudentCourseIds: ["c-shared", "c-reassigned"],
    });
  });
});

describe("resolveEffectiveCourseStudents", () => {
  const courseRows = [
    {
      id: "c-enrolled-multi",
      title: "Biology",
      legacyStudentUserId: "s1",
      legacyStudentName: "Alice",
    },
    {
      id: "c-enrolled-reassigned",
      title: "Chemistry",
      legacyStudentUserId: "s1",
      legacyStudentName: "Alice",
    },
    {
      id: "c-enrolled-no-legacy",
      title: "History",
      legacyStudentUserId: null,
      legacyStudentName: null,
    },
    {
      id: "c-legacy-only",
      title: "Art",
      legacyStudentUserId: "s1",
      legacyStudentName: "Alice",
    },
    {
      id: "c-unassigned",
      title: "Music",
      legacyStudentUserId: null,
      legacyStudentName: null,
    },
  ];

  const enrollmentRows = [
    {
      enrollmentId: "e1",
      courseId: "c-enrolled-multi",
      studentUserId: "s1",
      studentName: "Alice",
    },
    {
      enrollmentId: "e2",
      courseId: "c-enrolled-multi",
      studentUserId: "s2",
      studentName: "Ben",
    },
    {
      enrollmentId: "e3",
      courseId: "c-enrolled-reassigned",
      studentUserId: "s2",
      studentName: "Ben",
    },
    {
      enrollmentId: "e4",
      courseId: "c-enrolled-no-legacy",
      studentUserId: "s2",
      studentName: "Ben",
    },
  ];

  it("prefers enrollments when present and falls back to legacy otherwise", () => {
    const entries = resolveEffectiveCourseStudents(courseRows, enrollmentRows);
    expect(entries).toEqual([
      {
        courseId: "c-enrolled-multi",
        courseTitle: "Biology",
        studentUserId: "s1",
        studentName: "Alice",
        enrollmentId: "e1",
        source: "enrollment",
      },
      {
        courseId: "c-enrolled-multi",
        courseTitle: "Biology",
        studentUserId: "s2",
        studentName: "Ben",
        enrollmentId: "e2",
        source: "enrollment",
      },
      {
        courseId: "c-enrolled-reassigned",
        courseTitle: "Chemistry",
        studentUserId: "s2",
        studentName: "Ben",
        enrollmentId: "e3",
        source: "enrollment",
      },
      {
        courseId: "c-enrolled-no-legacy",
        courseTitle: "History",
        studentUserId: "s2",
        studentName: "Ben",
        enrollmentId: "e4",
        source: "enrollment",
      },
      {
        courseId: "c-legacy-only",
        courseTitle: "Art",
        studentUserId: "s1",
        studentName: "Alice",
        enrollmentId: null,
        source: "legacy",
      },
    ]);
  });

  it("filters by studentUserId without leaking reassigned legacy courses", () => {
    const s1Entries = resolveEffectiveCourseStudents(
      courseRows,
      enrollmentRows,
      "s1",
    );
    expect(s1Entries.map((e) => e.courseId)).toEqual([
      "c-enrolled-multi",
      "c-legacy-only",
    ]);

    const s2Entries = resolveEffectiveCourseStudents(
      courseRows,
      enrollmentRows,
      "s2",
    );
    expect(s2Entries.map((e) => e.courseId)).toEqual([
      "c-enrolled-multi",
      "c-enrolled-reassigned",
      "c-enrolled-no-legacy",
    ]);
  });
});

describe("resolveLessonDueDate", () => {
  it("overrides legacy due date when an enrollment schedule entry exists (including null)", () => {
    const scheduled = new Map<string, string | null>([
      ["l1:s1", "2026-12-01"],
      ["l2:s1", null],
    ]);

    expect(
      resolveLessonDueDate("l1", "s1", "2026-11-10", scheduled),
    ).toBe("2026-12-01");
    expect(
      resolveLessonDueDate("l2", "s1", "2026-11-10", scheduled),
    ).toBeNull();
    expect(
      resolveLessonDueDate("l1", "s2", "2026-11-10", scheduled),
    ).toBe("2026-11-10");
    expect(
      resolveLessonDueDate(null, "s1", "2026-11-10", scheduled),
    ).toBe("2026-11-10");
    expect(
      resolveLessonDueDate("l1", null, "2026-11-10", scheduled),
    ).toBe("2026-11-10");
  });
});

describe("planLegacyCourseStudentReassignment", () => {
  it("never reassigns existing takings on enrolled courses and only fills missing ones", () => {
    const plan = planLegacyCourseStudentReassignment({
      previousStudentUserId: "s1",
      nextStudentUserId: "s2",
      assignmentIds: ["a1", "a2"],
      enrollmentCount: 2,
      existingTakings: [
        { id: "t1", assignmentId: "a1", studentUserId: "s1" },
        { id: "t2", assignmentId: "a2", studentUserId: "s1" },
        { id: "t3", assignmentId: "a1", studentUserId: "s2" },
      ],
    });

    expect(plan).toEqual({
      reassignTakingIds: [],
      createMissingForStudentId: "s2",
      missingAssignmentIds: ["a2"],
    });
  });

  it("refuses to reassign legacy takings when the target student already has takings", () => {
    const plan = planLegacyCourseStudentReassignment({
      previousStudentUserId: "s1",
      nextStudentUserId: "s2",
      assignmentIds: ["a1", "a2"],
      enrollmentCount: 0,
      existingTakings: [
        { id: "t1", assignmentId: "a1", studentUserId: "s1" },
        { id: "t2", assignmentId: "a1", studentUserId: "s2" },
      ],
    });

    expect(plan).toEqual({
      reassignTakingIds: [],
      createMissingForStudentId: "s2",
      missingAssignmentIds: ["a2"],
    });
  });

  it("reassigns only the previous legacy student takings when no enrollments exist", () => {
    const plan = planLegacyCourseStudentReassignment({
      previousStudentUserId: "s1",
      nextStudentUserId: "s2",
      assignmentIds: ["a1", "a2"],
      enrollmentCount: 0,
      existingTakings: [
        { id: "t1", assignmentId: "a1", studentUserId: "s1" },
        { id: "t-other", assignmentId: "a2", studentUserId: "s3" },
      ],
    });

    expect(plan).toEqual({
      reassignTakingIds: ["t1"],
      createMissingForStudentId: "s2",
      missingAssignmentIds: ["a2"],
    });
  });

  it("is a no-op when target student is unchanged or null", () => {
    expect(
      planLegacyCourseStudentReassignment({
        previousStudentUserId: "s1",
        nextStudentUserId: "s1",
        assignmentIds: ["a1"],
        enrollmentCount: 0,
        existingTakings: [],
      }),
    ).toEqual({
      reassignTakingIds: [],
      createMissingForStudentId: null,
      missingAssignmentIds: [],
    });
    expect(
      planLegacyCourseStudentReassignment({
        previousStudentUserId: "s1",
        nextStudentUserId: null,
        assignmentIds: ["a1"],
        enrollmentCount: 0,
        existingTakings: [],
      }),
    ).toEqual({
      reassignTakingIds: [],
      createMissingForStudentId: null,
      missingAssignmentIds: [],
    });
  });
});
