export type LibraryBookCategory = "assigned" | "unassigned" | "teacher";
export type LibraryTab = "all" | LibraryBookCategory;

export type LibraryBook = {
  id: string;
  title: string;
  subject: string;
  authors: string;
  edition: string;
  category: LibraryBookCategory;
  summary: string;
};

export const LIBRARY_BOOKS: LibraryBook[] = [
  {
    id: "geometry-student-edition",
    title: "Geometry Student Edition",
    subject: "Mathematics",
    authors: "Homeschool Town Curriculum Team",
    edition: "5th Edition",
    category: "assigned",
    summary:
      "Euclidean geometry covering points, lines, triangles, polygons, congruence, and proofs.",
  },
  {
    id: "algebra-student-edition",
    title: "Algebra Student Edition",
    subject: "Mathematics",
    authors: "Homeschool Town Curriculum Team",
    edition: "3rd Edition",
    category: "assigned",
    summary:
      "Foundational algebra covering linear equations, inequalities, polynomials, and graphing.",
  },
  {
    id: "world-history-student-text",
    title: "World History Student Text",
    subject: "History",
    authors: "Homeschool Town Curriculum Team",
    edition: "4th Edition",
    category: "unassigned",
    summary:
      "Survey of ancient civilizations through modern world history with primary source excerpts.",
  },
  {
    id: "geometry-teacher-edition",
    title: "Geometry Teacher Edition",
    subject: "Mathematics",
    authors: "Homeschool Town Curriculum Team",
    edition: "5th Edition",
    category: "teacher",
    summary:
      "Teacher guide with pacing notes, worked solutions, and grading rubrics for Geometry.",
  },
];

export function librarySubjects(books: LibraryBook[]): string[] {
  return [...new Set(books.map((b) => b.subject))].sort();
}

export function filterLibraryBooks(
  books: LibraryBook[],
  options: {
    role: "parent" | "student";
    tab: LibraryTab;
    subject: string;
    query: string;
  },
): LibraryBook[] {
  const needle = options.query.trim().toLowerCase();
  return books.filter((book) => {
    if (options.role === "student" && book.category !== "assigned") {
      return false;
    }
    if (
      options.role === "parent" &&
      options.tab !== "all" &&
      book.category !== options.tab
    ) {
      return false;
    }
    if (options.subject && book.subject !== options.subject) {
      return false;
    }
    if (!needle) return true;
    return (
      book.title.toLowerCase().includes(needle) ||
      book.subject.toLowerCase().includes(needle) ||
      book.summary.toLowerCase().includes(needle)
    );
  });
}
