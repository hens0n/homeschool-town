import { describe, expect, it } from "vitest";
import {
  filterLibraryBooks,
  LIBRARY_BOOKS,
  librarySubjects,
} from "@/domain/library";
import {
  faqTags,
  filterFaqs,
  SUPPORT_FAQS,
  validateSupportTicket,
} from "@/domain/support";

describe("support domain", () => {
  it("lists sorted unique tags and filters FAQs by query and tag", () => {
    expect(faqTags(SUPPORT_FAQS)).toContain("Assessments");
    const assessmentFaqs = filterFaqs(SUPPORT_FAQS, {
      query: "",
      tag: "Assessments",
    });
    expect(assessmentFaqs.length).toBeGreaterThan(0);
    expect(assessmentFaqs.every((f) => f.tag === "Assessments")).toBe(true);

    const retake = filterFaqs(SUPPORT_FAQS, { query: "retake", tag: null });
    expect(retake.map((f) => f.id)).toContain("grant-retake");
  });

  it("validates support ticket inputs", () => {
    expect(
      validateSupportTicket({
        subject: "",
        description: "Help",
        supportType: "Technical",
      }),
    ).toEqual({ ok: false, error: "Subject is required" });
    expect(
      validateSupportTicket({
        subject: "Question",
        description: "Details",
        supportType: "Technical",
      }),
    ).toEqual({ ok: true });
  });
});

describe("library domain", () => {
  it("scopes students to assigned books only", () => {
    const studentBooks = filterLibraryBooks(LIBRARY_BOOKS, {
      role: "student",
      tab: "all",
      subject: "",
      query: "",
    });
    expect(studentBooks.length).toBeGreaterThan(0);
    expect(studentBooks.every((b) => b.category === "assigned")).toBe(true);
  });

  it("filters parent library by tab, subject, and query", () => {
    expect(librarySubjects(LIBRARY_BOOKS)).toContain("Mathematics");
    const teacher = filterLibraryBooks(LIBRARY_BOOKS, {
      role: "parent",
      tab: "teacher",
      subject: "",
      query: "",
    });
    expect(teacher.every((b) => b.category === "teacher")).toBe(true);

    const history = filterLibraryBooks(LIBRARY_BOOKS, {
      role: "parent",
      tab: "all",
      subject: "History",
      query: "world",
    });
    expect(history.map((b) => b.id)).toEqual(["world-history-student-text"]);
  });
});
