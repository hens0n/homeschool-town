"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { EnrichedLibraryBook } from "@/server/library";
import { saveBookReaderStateAction } from "@/server/library-actions";

const TOTAL_PAGES = 120;

export function BookReaderShell({ book }: { book: EnrichedLibraryBook }) {
  const [page, setPage] = useState(book.lastPage);
  const [zoom, setZoom] = useState(100);
  const [bookmarks, setBookmarks] = useState<number[]>(book.bookmarks);
  const [readSeconds, setReadSeconds] = useState(book.readSeconds);
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isBookmarked = bookmarks.includes(page);

  function toggleBookmark() {
    setBookmarks((prev) =>
      prev.includes(page)
        ? prev.filter((p) => p !== page)
        : [...prev, page].sort((a, b) => a - b),
    );
  }

  function handleSaveSession() {
    setStatus(null);
    startTransition(async () => {
      const res = await saveBookReaderStateAction({
        bookId: book.id,
        lastPage: page,
        readDeltaSeconds: 60,
        bookmarks,
      });
      if (res.ok) {
        setReadSeconds(res.readSeconds);
        setBookmarks(res.bookmarks);
        setStatus("Reading session saved.");
      }
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4 dark:border-white/10">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{book.title}</h1>
          <p className="text-xs text-black/60 dark:text-white/60">
            {book.subject} · {book.edition} · {book.authors}
          </p>
        </div>
        <Link
          href="/etextbooks"
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
        >
          Close reader
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          disabled={page <= 1}
          className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-white/20"
        >
          Previous Page
        </button>
        <label className="flex items-center gap-1.5 text-xs">
          <span>Page</span>
          <input
            type="number"
            min={1}
            max={TOTAL_PAGES}
            value={page}
            onChange={(e) =>
              setPage(
                Math.max(1, Math.min(TOTAL_PAGES, Number(e.target.value) || 1)),
              )
            }
            className="w-16 rounded border border-black/15 bg-transparent px-2 py-1 text-center dark:border-white/20"
          />
          <span>of {TOTAL_PAGES}</span>
        </label>
        <button
          type="button"
          onClick={() => setPage((p) => Math.min(TOTAL_PAGES, p + 1))}
          disabled={page >= TOTAL_PAGES}
          className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:border-white/20"
        >
          Next Page
        </button>

        <label className="ml-auto flex items-center gap-1.5 text-xs">
          <span>Zoom</span>
          <select
            aria-label="Zoom"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="rounded border border-black/15 bg-transparent px-2 py-1 dark:border-white/20"
          >
            <option value={90}>90%</option>
            <option value={100}>100%</option>
            <option value={125}>125%</option>
            <option value={150}>150%</option>
          </select>
        </label>

        <button
          type="button"
          onClick={toggleBookmark}
          className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
        >
          {isBookmarked ? "Remove Bookmark" : "Bookmark Page"}
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={handleSaveSession}
          className="rounded-md bg-foreground px-3 py-1.5 text-xs font-medium text-background disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save Session"}
        </button>
      </div>

      <article
        aria-label="eTextbook Page"
        className="min-h-72 rounded-lg border border-black/10 p-6 dark:border-white/15"
        style={{ fontSize: `${zoom}%` }}
      >
        <p className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
          Page {page}
        </p>
        <h2 className="mt-2 text-lg font-semibold">
          {book.title} — Chapter {Math.ceil(page / 15)}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-black/80 dark:text-white/80">
          {book.summary}
        </p>
      </article>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-black/60 dark:text-white/60">
        <div className="flex flex-wrap gap-4">
          <span>Read Time: {Math.floor(readSeconds / 60)}m</span>
          <span>
            Bookmarks:{" "}
            {bookmarks.length === 0 ? "None" : bookmarks.map((p) => `p.${p}`).join(", ")}
          </span>
        </div>
        {status ? <span role="status">{status}</span> : null}
      </div>
    </div>
  );
}
