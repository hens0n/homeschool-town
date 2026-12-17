import Link from "next/link";
import { computeCompletionPercent, formatReadingTime } from "@/domain/dashboard";
import type { DashboardReadingItem } from "@/server/dashboard";

export function ReadingListWidget({
  books,
}: {
  books: DashboardReadingItem[];
}) {
  return (
    <section
      aria-labelledby="reading-list-heading"
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="reading-list-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Reading List
        </h2>
        <Link
          href="/etextbooks"
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Browse Library
        </Link>
      </div>

      {books.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No assigned eTextbooks right now.
        </p>
      ) : (
        <ul className="mt-3 space-y-3 text-sm">
          {books.map((book) => {
            const pct = computeCompletionPercent(book.lastPage, book.pageCount);
            return (
              <li key={book.id} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    href={book.href}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {book.title}
                  </Link>
                  <span className="shrink-0 text-xs text-black/60 dark:text-white/60">
                    {formatReadingTime(book.readSeconds)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-black/60 dark:text-white/60">
                  <span>{book.subject}</span>
                  <span>
                    Page {book.lastPage} of {book.pageCount}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                  <div
                    className="h-full rounded-full bg-green-700 dark:bg-green-400"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
