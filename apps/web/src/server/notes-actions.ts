"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readSession } from "@/auth/session";
import {
  createNoteForUser,
  createNoteTagForUser,
  deleteNoteForUser,
  markNoteAlertReadForUser,
} from "@/server/notes";

const createNoteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  body: z.string().max(10000).default(""),
  courseId: z.string().uuid().nullable().optional(),
  lessonId: z.string().uuid().nullable().optional(),
  tagIds: z.array(z.string().uuid()).optional(),
  enableAlert: z.boolean().optional(),
});

const createTagSchema = z.object({
  name: z.string().trim().min(1, "Tag name is required").max(60),
});

const deleteNoteSchema = z.object({
  noteId: z.string().uuid(),
});

async function requireAuthenticatedUserId(): Promise<string> {
  const session = await readSession();
  if (!session) {
    redirect("/auth");
  }
  return session.userId;
}

function revalidateNotesPaths(courseId?: string | null) {
  revalidatePath("/notes");
  revalidatePath("/student/notes");
  if (courseId) {
    revalidatePath(`/courses/${courseId}`);
    revalidatePath(`/student/courses/${courseId}`);
  } else {
    revalidatePath("/courses");
    revalidatePath("/student/courses");
  }
}

export async function createNoteAction(input: {
  title: string;
  body: string;
  courseId?: string | null;
  lessonId?: string | null;
  tagIds?: string[];
  enableAlert?: boolean;
}): Promise<{ id: string }> {
  const userId = await requireAuthenticatedUserId();
  const parsed = createNoteSchema.parse(input);
  const result = await createNoteForUser(userId, {
    title: parsed.title,
    body: parsed.body,
    courseId: parsed.courseId ?? null,
    lessonId: parsed.lessonId ?? null,
    tagIds: parsed.tagIds ?? [],
    enableAlert: parsed.enableAlert ?? false,
  });
  revalidateNotesPaths(parsed.courseId ?? null);
  return result;
}

export async function createNoteTagAction(input: {
  name: string;
}): Promise<{ id: string; name: string }> {
  const userId = await requireAuthenticatedUserId();
  const parsed = createTagSchema.parse(input);
  const tag = await createNoteTagForUser(userId, parsed.name);
  revalidateNotesPaths();
  return tag;
}

export async function deleteNoteAction(
  noteId: string,
  courseId?: string | null,
): Promise<void> {
  const userId = await requireAuthenticatedUserId();
  const parsed = deleteNoteSchema.parse({ noteId });
  await deleteNoteForUser(userId, parsed.noteId);
  revalidateNotesPaths(courseId ?? null);
}

export async function markNoteAlertReadAction(
  noteId: string,
  courseId?: string | null,
): Promise<void> {
  const userId = await requireAuthenticatedUserId();
  const parsed = deleteNoteSchema.parse({ noteId });
  await markNoteAlertReadForUser(userId, parsed.noteId);
  revalidateNotesPaths(courseId ?? null);
}
