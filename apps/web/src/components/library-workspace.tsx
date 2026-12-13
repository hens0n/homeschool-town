"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  filterLibraryBooks,
  librarySubjects,
  type LibraryTab,
} from "@/domain/library";
import type { EnrichedLibraryBook } from "@/server/library";
import {
  assignBookAction,
  unassignBookAction,
} from "@/server/library-actions";

const PARENT_TABS: { key: LibraryTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "assigned", label: "Assigned" },
  { key: "unassigned", label: "Unassigned" },
  { key: "teacher", label: "Teacher Editions" },
];

export function LibraryWorkspace({
  books,
  role,
  students = [],
}: {
  books: EnrichedLibraryBook[];
  role: "parent" | "student";
  students?: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<LibraryTab>(
    role === "student" ? "assigned" : "all",
  );
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [assignStudentId, setAssignStudentId] = useState(
    students[0]?.id ?? "",
  );
  const [isPending, startTransition] = useTransition();

  const selectedBook = selectedBookId
    ? books.find((b) => b.id === selectedBookId) ?? null
    : null;

  const subjects = librarySubjects(
    role === "student" ? books.filter((b) => b.category === "assigned") : books,
  );
  const visible = filterLibraryBooks(books, {
    role,
    tab,
    subject,
    query,
  }) as EnrichedLibraryBook[];

  function handleAssign(bookId: string) {
    if (!assignStudentId) return;
    startTransition(async () => {
      await assignBookAction(bookId, assignStudentId);
      router.refresh();
    });
  }

  function handleUnassign(bookId: string, studentId: string) {
    startTransition(async () => {
      await unassignBookAction(bookId, studentId);
      router.refresh();
    });
  }

  return (
    <div className="mt-6 space-y-6">
      {role === "parent" ? (
        <div
          role="tablist"
          aria-label="Library categories"
          className="flex flex-wrap gap-1 border-b border-black/10 dark:border-white/10"
        >
          {PARENT_TABS.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={
                  active
                    ? "-mb-px border-b-2 border-foreground px-4 py-2 text-sm font-medium"
                    : "px-4 py-2 text-sm text-black/60 hover:text-foreground dark:text-white/60"
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <label className="block flex-1 min-w-52 text-sm">
          <span className="mb-1 block text-xs text-black/60 dark:text-white/60">
            Search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search library"
            className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-xs text-black/60 dark:text-white/60">
            Subject
          </span>
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          >
            <option value="">All Subjects</option>
            {subjects.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-black/60 dark:text-white/60">
          No books match the current filter.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((book) => (
            <article
              key={book.id}
              aria-label={book.title}
              className="flex flex-col justify-between rounded-lg border border-black/10 p-4 dark:border-white/15"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold">{book.title}</h2>
                  <span className="shrink-0 rounded bg-black/5 px-2 py-0.5 text-xs text-black/60 dark:bg-white/10 dark:text-white/60">
                    {book.subject}
                  </span>
                </div>
                <p className="mt-1 text-xs text-black/50 dark:text-white/50">
                  {book.edition} · {book.authors}
                </p>
                <p className="mt-2 text-sm text-black/75 dark:text-white/75">
                  {book.summary}
                </p>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBookId(book.id)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Details
                </button>
                <Link
                  href={`/etextbooks/reader/${book.id}`}
                  className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background"
                >
                  Open Textbook
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedBook ? (
        <div
          role="dialog"
          aria-label={selectedBook.title}
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              {selectedBook.title}
            </h2>
            <p className="mt-1 text-xs text-black/60 dark:text-white/60">
              {selectedBook.subject} · {selectedBook.edition} ·{" "}
              {selectedBook.authors}
            </p>
            <p className="mt-3 text-sm text-black/80 dark:text-white/80">
              {selectedBook.summary}
            </p>
            <p className="mt-3 text-xs text-black/60 dark:text-white/60">
              Read Time: {Math.floor(selectedBook.readSeconds / 60)}m ·
              Bookmarks: {selectedBook.bookmarks.length} · Last Page:{" "}
              {selectedBook.lastPage}
            </p>

            {role === "parent" &&
            selectedBook.category !== "teacher" &&
            students.length > 0 ? (
              <div className="mt-4 space-y-2 border-t border-black/10 pt-3 text-sm dark:border-white/10">
                <p className="text-xs font-medium">Assign to Student</p>
                <div className="flex gap-2">
                  <select
                    aria-label="Assign student"
                    value={assignStudentId}
                    onChange={(e) => setAssignStudentId(e.target.value)}
                    className="flex-1 rounded-md border border-black/15 bg-transparent px-2.5 py-1.5 text-xs dark:border-white/20"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleAssign(selectedBook.id)}
                    className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background disabled:opacity-50"
                  >
                    Assign
                  </button>
                </div>
                {selectedBook.assignedStudentIds.length > 0 ? (
                  <ul className="space-y-1 pt-1 text-xs">
                    {selectedBook.assignedStudentIds.map((sid) => {
                      const st = students.find((s) => s.id === sid);
                      return (
                        <li
                          key={sid}
                          className="flex items-center justify-between"
                        >
                          <span>{st?.name ?? "Student"}</span>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleUnassign(selectedBook.id, sid)}
                            className="text-red-600 hover:underline dark:text-red-400"
                          >
                            Unassign
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <Link
                href={`/etextbooks/reader/${selectedBook.id}`}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Open Textbook
              </Link>
              <button
                type="button"
                onClick={() => setSelectedBookId(null)}
                className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
