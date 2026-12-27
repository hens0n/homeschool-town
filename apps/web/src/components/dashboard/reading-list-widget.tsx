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
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="reading-list-heading"
          className="text-base font-semibold tracking-tight"
        >
          Reading List
        </h2>
        <Link
          href="/etextbooks"
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          Browse Library
        </Link>
      </div>

      {books.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          No assigned eTextbooks right now.
        </p>
      ) : (
        <ul className="mt-4 space-y-3.5 text-sm">
          {books.map((book) => {
            const pct = computeCompletionPercent(book.lastPage, book.pageCount);
            return (
              <li
                key={book.id}
                className="space-y-1.5 rounded-lg border border-border bg-surface-muted/40 p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <Link
                    href={book.href}
                    className="font-medium text-foreground hover:text-accent hover:underline"
                  >
                    {book.title}
                  </Link>
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {formatReadingTime(book.readSeconds)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>{book.subject}</span>
                  <span className="tabular-nums">
                    Page {book.lastPage} of {book.pageCount}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-border">
                  <div
                    className="h-full rounded-full bg-success"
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
