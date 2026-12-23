"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readSession, requireParent } from "@/auth/session";
import {
  assignBookForHousehold,
  saveBookReaderState,
  unassignBookForHousehold,
} from "@/server/library";

const bookIdSchema = z.string().trim().min(1).max(120);
const studentUserIdSchema = z.string().uuid();
const readerStateSchema = z.object({
  bookId: bookIdSchema,
  lastPage: z.number().finite().min(1).max(200),
  readDeltaSeconds: z.number().finite().min(0).max(86400),
  bookmarks: z.array(z.number().int().min(1).max(200)).max(200),
});

export async function assignBookAction(
  bookId: string,
  studentUserId: string,
): Promise<{ ok: boolean }> {
  const session = await requireParent();
  const parsedBookId = bookIdSchema.safeParse(bookId);
  const parsedStudentId = studentUserIdSchema.safeParse(studentUserId);
  if (!parsedBookId.success || !parsedStudentId.success) {
    return { ok: false };
  }

  const ok = await assignBookForHousehold(
    session.userId,
    parsedBookId.data,
    parsedStudentId.data,
  );
  if (ok) {
    revalidatePath("/etextbooks");
  }
  return { ok };
}

export async function unassignBookAction(
  bookId: string,
  studentUserId: string,
): Promise<{ ok: boolean }> {
  const session = await requireParent();
  const parsedBookId = bookIdSchema.safeParse(bookId);
  const parsedStudentId = studentUserIdSchema.safeParse(studentUserId);
  if (!parsedBookId.success || !parsedStudentId.success) {
    return { ok: false };
  }

  const ok = await unassignBookForHousehold(
    session.userId,
    parsedBookId.data,
    parsedStudentId.data,
  );
  if (ok) {
    revalidatePath("/etextbooks");
  }
  return { ok };
}

export async function saveBookReaderStateAction(input: {
  bookId: string;
  lastPage: number;
  readDeltaSeconds: number;
  bookmarks: number[];
}): Promise<
  | { ok: true; readSeconds: number; lastPage: number; bookmarks: number[] }
  | { ok: false }
> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const parsed = readerStateSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const updated = await saveBookReaderState(session.userId, parsed.data);
  if (!updated) return { ok: false };

  revalidatePath(`/etextbooks/reader/${parsed.data.bookId}`);
  revalidatePath("/etextbooks");
  return { ok: true, ...updated };
}
