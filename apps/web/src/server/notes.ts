import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  courses,
  lessons,
  noteTagLinks,
  noteTags,
  notes,
} from "@/db/schema";
import { loadUserContext } from "@/server/auth-context";
import {
  resolveHouseholdCourseStudents,
  resolveStudentEffectiveCourses,
} from "@/server/course-enrollments";
import {
  normalizeTagName,
  type NoteCourseOption,
  type NoteItem,
  type NoteTag,
} from "@/domain/notes";

export async function listNoteTagsForUser(userId: string): Promise<NoteTag[]> {
  const user = await loadUserContext(userId);
  if (!user) return [];

  return db
    .select({ id: noteTags.id, name: noteTags.name })
    .from(noteTags)
    .where(
      and(
        eq(noteTags.householdId, user.householdId),
        eq(noteTags.authorUserId, user.id),
      ),
    )
    .orderBy(asc(noteTags.name));
}

export async function listNoteCourseOptionsForUser(
  userId: string,
  studentFilterId?: string | null,
): Promise<NoteCourseOption[]> {
  const user = await loadUserContext(userId);
  if (!user) return [];

  let courseRows: Array<{ id: string; title: string }>;
  if (user.role === "student") {
    const entries = await resolveStudentEffectiveCourses(user.id);
    courseRows = entries
      .map((e) => ({ id: e.courseId, title: e.courseTitle }))
      .sort((a, b) => a.title.localeCompare(b.title));
  } else if (studentFilterId) {
    const entries = await resolveHouseholdCourseStudents(user.householdId, {
      studentUserId: studentFilterId,
    });
    const seen = new Set<string>();
    courseRows = [];
    for (const e of entries) {
      if (seen.has(e.courseId)) continue;
      seen.add(e.courseId);
      courseRows.push({ id: e.courseId, title: e.courseTitle });
    }
    courseRows.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    courseRows = await db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(eq(courses.householdId, user.householdId))
      .orderBy(asc(courses.title));
  }

  if (courseRows.length === 0) return [];

  const lessonRows = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
      title: lessons.title,
    })
    .from(lessons)
    .where(
      inArray(
        lessons.courseId,
        courseRows.map((c) => c.id),
      ),
    )
    .orderBy(asc(lessons.sortOrder), asc(lessons.title));

  const lessonsByCourse = new Map<string, { id: string; title: string }[]>();
  for (const lesson of lessonRows) {
    const list = lessonsByCourse.get(lesson.courseId) ?? [];
    list.push({ id: lesson.id, title: lesson.title });
    lessonsByCourse.set(lesson.courseId, list);
  }

  return courseRows.map((course) => ({
    id: course.id,
    title: course.title,
    lessons: lessonsByCourse.get(course.id) ?? [],
  }));
}

export async function listNotesForUser(
  userId: string,
  courseId?: string | null,
): Promise<NoteItem[]> {
  const user = await loadUserContext(userId);
  if (!user) return [];

  const whereClause = courseId
    ? and(
        eq(notes.householdId, user.householdId),
        eq(notes.authorUserId, user.id),
        eq(notes.courseId, courseId),
      )
    : and(
        eq(notes.householdId, user.householdId),
        eq(notes.authorUserId, user.id),
      );

  const rows = await db
    .select({
      id: notes.id,
      title: notes.title,
      body: notes.body,
      courseId: notes.courseId,
      courseTitle: courses.title,
      lessonId: notes.lessonId,
      lessonTitle: lessons.title,
      enableAlert: notes.enableAlert,
      alertRead: notes.alertRead,
      createdAt: notes.createdAt,
    })
    .from(notes)
    .leftJoin(courses, eq(notes.courseId, courses.id))
    .leftJoin(lessons, eq(notes.lessonId, lessons.id))
    .where(whereClause)
    .orderBy(desc(notes.createdAt), asc(notes.title));

  if (rows.length === 0) return [];

  const noteIds = rows.map((r) => r.id);
  const tagRows = await db
    .select({
      noteId: noteTagLinks.noteId,
      tagId: noteTags.id,
      tagName: noteTags.name,
    })
    .from(noteTagLinks)
    .innerJoin(noteTags, eq(noteTagLinks.tagId, noteTags.id))
    .where(inArray(noteTagLinks.noteId, noteIds))
    .orderBy(asc(noteTags.name));

  const tagsByNote = new Map<string, NoteTag[]>();
  for (const row of tagRows) {
    const list = tagsByNote.get(row.noteId) ?? [];
    list.push({ id: row.tagId, name: row.tagName });
    tagsByNote.set(row.noteId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    courseId: row.courseId,
    courseTitle: row.courseTitle ?? null,
    lessonId: row.lessonId,
    lessonTitle: row.lessonTitle ?? null,
    tags: tagsByNote.get(row.id) ?? [],
    enableAlert: row.enableAlert,
    alertRead: row.alertRead,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createNoteTagForUser(
  userId: string,
  rawName: string,
): Promise<NoteTag> {
  const user = await loadUserContext(userId);
  if (!user) throw new Error("User not found");

  const name = normalizeTagName(rawName);
  if (!name) throw new Error("Tag name is required");

  const existing = await listNoteTagsForUser(user.id);
  const match = existing.find(
    (tag) => tag.name.toLowerCase() === name.toLowerCase(),
  );
  if (match) return match;

  const [created] = await db
    .insert(noteTags)
    .values({
      householdId: user.householdId,
      authorUserId: user.id,
      name,
    })
    .returning({ id: noteTags.id, name: noteTags.name });

  return created;
}

export type CreateNoteInput = {
  title: string;
  body: string;
  courseId?: string | null;
  lessonId?: string | null;
  tagIds?: string[];
  enableAlert?: boolean;
};

export async function createNoteForUser(
  userId: string,
  input: CreateNoteInput,
): Promise<{ id: string }> {
  const user = await loadUserContext(userId);
  if (!user) throw new Error("User not found");

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  let courseId: string | null = input.courseId ?? null;
  let lessonId: string | null = input.lessonId ?? null;

  if (courseId) {
    if (user.role === "student") {
      const [enrolled] = await resolveStudentEffectiveCourses(user.id, [
        courseId,
      ]);
      if (!enrolled) {
        courseId = null;
        lessonId = null;
      }
    } else {
      const [course] = await db
        .select({ id: courses.id })
        .from(courses)
        .where(
          and(
            eq(courses.id, courseId),
            eq(courses.householdId, user.householdId),
          ),
        )
        .limit(1);
      if (!course) {
        courseId = null;
        lessonId = null;
      }
    }
  } else {
    lessonId = null;
  }

  if (courseId && lessonId) {
    const [lesson] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.id, lessonId), eq(lessons.courseId, courseId)))
      .limit(1);
    if (!lesson) {
      lessonId = null;
    }
  }

  const created = await db.transaction(async (tx) => {
    const [noteRow] = await tx
      .insert(notes)
      .values({
        householdId: user.householdId,
        authorUserId: user.id,
        courseId,
        lessonId,
        title,
        body: input.body.trim(),
        enableAlert: input.enableAlert ?? false,
        alertRead: false,
      })
      .returning({ id: notes.id });

    const requestedTagIds = Array.from(new Set(input.tagIds ?? []));
    if (requestedTagIds.length > 0) {
      const ownedTags = await tx
        .select({ id: noteTags.id })
        .from(noteTags)
        .where(
          and(
            eq(noteTags.householdId, user.householdId),
            eq(noteTags.authorUserId, user.id),
            inArray(noteTags.id, requestedTagIds),
          ),
        );
      if (ownedTags.length > 0) {
        await tx
          .insert(noteTagLinks)
          .values(
            ownedTags.map((tag) => ({
              noteId: noteRow.id,
              tagId: tag.id,
            })),
          )
          .onConflictDoNothing({
            target: [noteTagLinks.noteId, noteTagLinks.tagId],
          });
      }
    }

    return noteRow;
  });

  return { id: created.id };
}

export async function markNoteAlertReadForUser(
  userId: string,
  noteId: string,
): Promise<void> {
  const user = await loadUserContext(userId);
  if (!user) return;

  await db
    .update(notes)
    .set({ alertRead: true, updatedAt: new Date() })
    .where(
      and(
        eq(notes.id, noteId),
        eq(notes.householdId, user.householdId),
        eq(notes.authorUserId, user.id),
      ),
    );
}

export async function deleteNoteForUser(
  userId: string,
  noteId: string,
): Promise<void> {
  const user = await loadUserContext(userId);
  if (!user) return;

  await db
    .delete(notes)
    .where(
      and(
        eq(notes.id, noteId),
        eq(notes.householdId, user.householdId),
        eq(notes.authorUserId, user.id),
      ),
    );
}
