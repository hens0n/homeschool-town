import { describe, expect, it } from "vitest";
import {
  MAX_SEARCH_QUERY_LENGTH,
  appendStudentFilterToHref,
  filterQuickActions,
  groupSearchResults,
  normalizeSearchQuery,
  type SearchResultItem,
} from "@/domain/search";

describe("search domain helpers", () => {
  describe("normalizeSearchQuery", () => {
    it("returns empty string for nullish or whitespace-only input", () => {
      expect(normalizeSearchQuery(null)).toBe("");
      expect(normalizeSearchQuery(undefined)).toBe("");
      expect(normalizeSearchQuery("")).toBe("");
      expect(normalizeSearchQuery("   \t\n  ")).toBe("");
    });

    it("trims and collapses internal whitespace", () => {
      expect(normalizeSearchQuery("  algebra   1\n\tunit  2  ")).toBe(
        "algebra 1 unit 2",
      );
    });

    it("truncates to MAX_SEARCH_QUERY_LENGTH", () => {
      const longQuery = ` ${"a".repeat(MAX_SEARCH_QUERY_LENGTH + 25)} `;
      const normalized = normalizeSearchQuery(longQuery);
      expect(normalized).toHaveLength(MAX_SEARCH_QUERY_LENGTH);
      expect(normalized).toBe("a".repeat(MAX_SEARCH_QUERY_LENGTH));
    });
  });

  describe("filterQuickActions", () => {
    it("returns all parent quick actions for an empty query", () => {
      const actions = filterQuickActions("parent", "   ");
      expect(actions.length).toBeGreaterThan(0);
      expect(actions.every((a) => a.kind === "action")).toBe(true);
      expect(actions.some((a) => a.href === "/budget")).toBe(true);
      expect(actions.some((a) => a.href === "/attendance")).toBe(true);
    });

    it("filters parent quick actions by title, subtitle, and badge case-insensitively", () => {
      const byTitle = filterQuickActions("parent", "TRANSCRIPT");
      expect(byTitle.map((a) => a.id)).toEqual(["action-open-transcript"]);

      const bySubtitle = filterQuickActions("parent", "csv exports");
      expect(bySubtitle.map((a) => a.id)).toEqual(["action-open-reports"]);

      const byBadge = filterQuickActions("parent", "records");
      expect(byBadge.map((a) => a.id)).toEqual([
        "action-open-transcript",
        "action-open-logs",
        "action-open-packet",
        "action-open-budget",
      ]);

      expect(filterQuickActions("parent", "nonexistent-xyz")).toEqual([]);
    });

    it("returns only student-scoped quick actions and never parent-only actions", () => {
      const actions = filterQuickActions("student", "");
      expect(actions.length).toBeGreaterThan(0);
      expect(actions.some((a) => a.href === "/student/today")).toBe(true);
      expect(actions.some((a) => a.href === "/student/assignments")).toBe(true);
      expect(actions.some((a) => a.href === "/budget")).toBe(false);
      expect(actions.some((a) => a.href === "/attendance")).toBe(false);
      expect(actions.some((a) => a.href === "/profile/transcript")).toBe(false);
      expect(actions.some((a) => a.href === "/planner")).toBe(false);
      expect(actions.some((a) => a.href === "/reports")).toBe(false);
    });

    it("filters student quick actions case-insensitively", () => {
      const notesMatch = filterQuickActions("student", "tagged notes");
      expect(notesMatch.map((a) => a.id)).toEqual(["action-student-notes"]);

      const budgetMatch = filterQuickActions("student", "budget");
      expect(budgetMatch).toEqual([]);
    });
  });

  describe("groupSearchResults", () => {
    it("returns an empty array when given no items", () => {
      expect(groupSearchResults([])).toEqual([]);
    });

    it("groups and orders kinds consistently regardless of input order", () => {
      const items: SearchResultItem[] = [
        {
          id: "student-1",
          kind: "student",
          title: "Maya",
          subtitle: "maya@example.com",
          href: "/profile/student/s1",
          badge: "Student",
        },
        {
          id: "budget-1",
          kind: "budget",
          title: "Math Workbook",
          subtitle: "Publisher · $45",
          href: "/budget",
          badge: "Budget",
        },
        {
          id: "portfolio-1",
          kind: "portfolio",
          title: "Leaf Rubbing",
          subtitle: "art · 2026-12-01",
          href: "/portfolio",
          badge: "Portfolio",
        },
        {
          id: "assignment-1",
          kind: "assignment",
          title: "Quiz 1",
          subtitle: "Algebra I",
          href: "/assignments",
          badge: "Assignment",
        },
        {
          id: "note-1",
          kind: "note",
          title: "Lab Reminder",
          subtitle: "Bring goggles",
          href: "/notes",
          badge: "Note",
        },
        {
          id: "course-1",
          kind: "course",
          title: "Algebra I",
          subtitle: "Active course",
          href: "/courses/c1",
          badge: "Course",
        },
        {
          id: "lesson-1",
          kind: "lesson",
          title: "Linear Equations",
          subtitle: "Algebra I",
          href: "/courses/c1/l1",
          badge: "Lesson",
        },
        {
          id: "reading-1",
          kind: "reading",
          title: "The Hobbit",
          subtitle: "Tolkien",
          href: "/logs",
          badge: "Reading",
        },
        {
          id: "action-1",
          kind: "action",
          title: "Log Attendance",
          subtitle: "Mark daily status",
          href: "/attendance",
          badge: "Action",
        },
      ];

      const grouped = groupSearchResults(items);

      expect(grouped.map((g) => ({ key: g.key, label: g.label }))).toEqual([
        { key: "actions", label: "Quick Actions" },
        { key: "courses", label: "Courses" },
        { key: "lessons", label: "Lessons & Assignments" },
        { key: "records", label: "Notes, Reading & Records" },
        { key: "budget", label: "Budget & Licenses" },
        { key: "students", label: "Students" },
      ]);

      expect(grouped[2].items.map((i) => i.id)).toEqual([
        "assignment-1",
        "lesson-1",
      ]);
      expect(grouped[3].items.map((i) => i.id)).toEqual([
        "portfolio-1",
        "note-1",
        "reading-1",
      ]);
    });

    it("omits groups with no matching items", () => {
      const grouped = groupSearchResults([
        {
          id: "course-1",
          kind: "course",
          title: "Biology",
          subtitle: "Active course",
          href: "/courses/c1",
          badge: "Course",
        },
        {
          id: "student-1",
          kind: "student",
          title: "Leo",
          subtitle: "leo@example.com",
          href: "/profile/student/s2",
          badge: "Student",
        },
      ]);

      expect(grouped.map((g) => g.key)).toEqual(["courses", "students"]);
    });
  });

  describe("appendStudentFilterToHref", () => {
    it("returns href unchanged when studentId is missing", () => {
      expect(appendStudentFilterToHref("/logs", null)).toBe("/logs");
      expect(appendStudentFilterToHref("/logs", undefined)).toBe("/logs");
      expect(appendStudentFilterToHref("/logs", "")).toBe("/logs");
    });

    it("returns href unchanged when href already has query params", () => {
      expect(appendStudentFilterToHref("/logs?tab=reading", "student-1")).toBe(
        "/logs?tab=reading",
      );
    });

    it("appends encoded student query parameter", () => {
      expect(appendStudentFilterToHref("/assignments", "abc-123")).toBe(
        "/assignments?student=abc-123",
      );
      expect(appendStudentFilterToHref("/portfolio", "id with spaces&chars")).toBe(
        "/portfolio?student=id%20with%20spaces%26chars",
      );
    });
  });
});
