export type CourseDetailTab =
  | "lessons"
  | "notes"
  | "teacher"
  | "info"
  | "resources";

export type NoteTag = {
  id: string;
  name: string;
};

export type NoteItem = {
  id: string;
  title: string;
  body: string;
  courseId: string | null;
  courseTitle: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  tags: NoteTag[];
  enableAlert?: boolean;
  alertRead?: boolean;
  createdAt: string;
};

export type NoteLessonOption = {
  id: string;
  title: string;
};

export type NoteCourseOption = {
  id: string;
  title: string;
  lessons: NoteLessonOption[];
};

export function emptyNotesMessage(): string {
  return "You don't have any notes";
}

export function parseCourseDetailTab(
  raw: string | null | undefined,
): CourseDetailTab {
  if (
    raw === "notes" ||
    raw === "teacher" ||
    raw === "info" ||
    raw === "resources"
  ) {
    return raw;
  }
  return "lessons";
}

export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export type NoteFilters = {
  query?: string;
  courseId?: string | null;
  tagId?: string | null;
};

export function filterNotes(
  items: NoteItem[],
  filters: NoteFilters,
): NoteItem[] {
  const q = (filters.query ?? "").trim().toLowerCase();
  const courseId = filters.courseId ?? null;
  const tagId = filters.tagId ?? null;

  return items.filter((item) => {
    if (courseId && item.courseId !== courseId) {
      return false;
    }
    if (tagId && !item.tags.some((t) => t.id === tagId)) {
      return false;
    }
    if (q.length > 0) {
      const inTitle = item.title.toLowerCase().includes(q);
      const inBody = item.body.toLowerCase().includes(q);
      const inTags = item.tags.some((t) => t.name.toLowerCase().includes(q));
      const inCourse = (item.courseTitle ?? "").toLowerCase().includes(q);
      const inLesson = (item.lessonTitle ?? "").toLowerCase().includes(q);
      if (!inTitle && !inBody && !inTags && !inCourse && !inLesson) {
        return false;
      }
    }
    return true;
  });
}

export function countUnreadNoteAlerts(items: NoteItem[]): number {
  return items.filter((n) => n.enableAlert === true && n.alertRead !== true)
    .length;
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function formatNotesCsv(items: NoteItem[]): string {
  const header = ["Title", "Course", "Lesson", "Tags", "Alert", "Body", "Created"];
  const lines = [header.join(",")];
  for (const note of items) {
    lines.push(
      [
        note.title,
        note.courseTitle ?? "",
        note.lessonTitle ?? "",
        note.tags.map((t) => t.name).join("; "),
        note.enableAlert ? (note.alertRead ? "Read" : "Unread") : "Off",
        note.body,
        note.createdAt.slice(0, 10),
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
