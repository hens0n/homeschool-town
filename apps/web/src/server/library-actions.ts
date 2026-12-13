"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { readSession, requireParent } from "@/auth/session";
import {
  assignBookForHousehold,
  saveBookReaderState,
  unassignBookForHousehold,
} from "@/server/library";

export async function assignBookAction(
  bookId: string,
  studentUserId: string,
): Promise<{ ok: boolean }> {
  const session = await requireParent();
  const ok = await assignBookForHousehold(
    session.userId,
    bookId,
    studentUserId,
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
  const ok = await unassignBookForHousehold(
    session.userId,
    bookId,
    studentUserId,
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

  const updated = await saveBookReaderState(session.userId, input);
  if (!updated) return { ok: false };

  revalidatePath(`/etextbooks/reader/${input.bookId}`);
  revalidatePath("/etextbooks");
  return { ok: true, ...updated };
}
