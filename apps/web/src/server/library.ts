import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { bookAssignments, users } from "@/db/schema";
import { LIBRARY_BOOKS, type LibraryBook } from "@/domain/library";

export type EnrichedLibraryBook = LibraryBook & {
  assignedStudentIds: string[];
  readSeconds: number;
  lastPage: number;
  bookmarks: number[];
};

export async function listLibraryBooksForUser(
  userId: string,
): Promise<EnrichedLibraryBook[]> {
  const [user] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) return [];

  const rows = await db
    .select()
    .from(bookAssignments)
    .where(eq(bookAssignments.householdId, user.householdId));

  const byBook = new Map<string, typeof rows>();
  for (const row of rows) {
    const list = byBook.get(row.bookId) ?? [];
    list.push(row);
    byBook.set(row.bookId, list);
  }

  return LIBRARY_BOOKS.map((book) => {
    const assigned = byBook.get(book.id) ?? [];
    const assignedStudentIds = assigned.map((r) => r.studentUserId);
    const mine =
      user.role === "student"
        ? assigned.find((r) => r.studentUserId === userId)
        : assigned[0];

    let bookmarks: number[] = [];
    if (mine?.bookmarksJson) {
      try {
        const parsed = JSON.parse(mine.bookmarksJson);
        if (Array.isArray(parsed)) {
          bookmarks = parsed.map(Number).filter((n) => Number.isFinite(n));
        }
      } catch {
        bookmarks = [];
      }
    }

    const effectiveCategory =
      book.category === "teacher"
        ? "teacher"
        : assignedStudentIds.length > 0
          ? "assigned"
          : book.category;

    return {
      ...book,
      category: effectiveCategory,
      assignedStudentIds,
      readSeconds: mine?.readSeconds ?? 0,
      lastPage: mine?.lastPage ?? 1,
      bookmarks,
    };
  });
}

export async function getLibraryBookForReader(
  userId: string,
  bookId: string,
): Promise<EnrichedLibraryBook | null> {
  const all = await listLibraryBooksForUser(userId);
  return all.find((b) => b.id === bookId) ?? null;
}

export async function assignBookForHousehold(
  parentUserId: string,
  bookId: string,
  studentUserId: string,
): Promise<boolean> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return false;

  const [existing] = await db
    .select({ id: bookAssignments.id })
    .from(bookAssignments)
    .where(
      and(
        eq(bookAssignments.householdId, parent.householdId),
        eq(bookAssignments.bookId, bookId),
        eq(bookAssignments.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  if (!existing) {
    await db.insert(bookAssignments).values({
      householdId: parent.householdId,
      bookId,
      studentUserId,
    });
  }
  return true;
}

export async function unassignBookForHousehold(
  parentUserId: string,
  bookId: string,
  studentUserId: string,
): Promise<boolean> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return false;

  await db
    .delete(bookAssignments)
    .where(
      and(
        eq(bookAssignments.householdId, parent.householdId),
        eq(bookAssignments.bookId, bookId),
        eq(bookAssignments.studentUserId, studentUserId),
      ),
    );
  return true;
}

export async function saveBookReaderState(
  userId: string,
  input: {
    bookId: string;
    lastPage: number;
    readDeltaSeconds: number;
    bookmarks: number[];
  },
): Promise<{ readSeconds: number; lastPage: number; bookmarks: number[] } | null> {
  const [user] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return null;

  const [existing] = await db
    .select()
    .from(bookAssignments)
    .where(
      and(
        eq(bookAssignments.householdId, user.householdId),
        eq(bookAssignments.bookId, input.bookId),
        eq(bookAssignments.studentUserId, userId),
      ),
    )
    .limit(1);

  const safePage = Math.max(1, Math.min(200, Math.round(input.lastPage)));
  const safeBookmarks = [...new Set(input.bookmarks)].sort((a, b) => a - b);
  const delta = Math.max(0, Math.round(input.readDeltaSeconds));

  if (existing) {
    const nextRead = existing.readSeconds + delta;
    await db
      .update(bookAssignments)
      .set({
        lastPage: safePage,
        readSeconds: nextRead,
        bookmarksJson: JSON.stringify(safeBookmarks),
        updatedAt: new Date(),
      })
      .where(eq(bookAssignments.id, existing.id));
    return { readSeconds: nextRead, lastPage: safePage, bookmarks: safeBookmarks };
  }

  await db.insert(bookAssignments).values({
    householdId: user.householdId,
    bookId: input.bookId,
    studentUserId: userId,
    lastPage: safePage,
    readSeconds: delta,
    bookmarksJson: JSON.stringify(safeBookmarks),
  });
  return { readSeconds: delta, lastPage: safePage, bookmarks: safeBookmarks };
}
