import { describe, expect, it } from "vitest";
import {
  emptyNotesMessage,
  filterNotes,
  normalizeTagName,
  parseCourseDetailTab,
  type NoteItem,
} from "@/domain/notes";

const SAMPLE_NOTES: NoteItem[] = [
  {
    id: "n-1",
    title: "Points and lines vocabulary",
    body: "Review collinear and coplanar definitions.",
    courseId: "c-geo",
    courseTitle: "Geometry",
    lessonId: "l-1",
    lessonTitle: "Lesson 1 — Points and Lines",
    tags: [{ id: "t-quiz", name: "Quiz Prep" }],
    createdAt: "2026-12-09T00:00:00.000Z",
  },
  {
    id: "n-2",
    title: "General household reminder",
    body: "Order graph paper before Friday.",
    courseId: null,
    courseTitle: null,
    lessonId: null,
    lessonTitle: null,
    tags: [{ id: "t-admin", name: "Supplies" }],
    createdAt: "2026-12-09T01:00:00.000Z",
  },
];

describe("notes domain helpers", () => {
  it("parses course detail tabs with lessons default", () => {
    expect(parseCourseDetailTab(undefined)).toBe("lessons");
    expect(parseCourseDetailTab("")).toBe("lessons");
    expect(parseCourseDetailTab("other")).toBe("lessons");
    expect(parseCourseDetailTab("notes")).toBe("notes");
  });

  it("normalizes tag names and exposes empty state copy", () => {
    expect(normalizeTagName("  Quiz   Prep  ")).toBe("Quiz Prep");
    expect(emptyNotesMessage()).toBe("You don't have any notes");
  });

  it("filters notes by query, course, and tag", () => {
    expect(filterNotes(SAMPLE_NOTES, {})).toHaveLength(2);
    expect(
      filterNotes(SAMPLE_NOTES, { courseId: "c-geo" }).map((n) => n.id),
    ).toEqual(["n-1"]);
    expect(
      filterNotes(SAMPLE_NOTES, { tagId: "t-admin" }).map((n) => n.id),
    ).toEqual(["n-2"]);
    expect(
      filterNotes(SAMPLE_NOTES, { query: "collinear" }).map((n) => n.id),
    ).toEqual(["n-1"]);
    expect(
      filterNotes(SAMPLE_NOTES, { query: "supplies" }).map((n) => n.id),
    ).toEqual(["n-2"]);
    expect(
      filterNotes(SAMPLE_NOTES, { query: "nonexistent" }),
    ).toHaveLength(0);
  });
});
