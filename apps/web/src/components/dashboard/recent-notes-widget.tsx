import Link from "next/link";
import { truncateNotePreview } from "@/domain/dashboard";
import type { NoteItem } from "@/domain/notes";

export function RecentNotesWidget({
  notes,
  notesHref,
}: {
  notes: NoteItem[];
  notesHref: string;
}) {
  return (
    <section
      aria-labelledby="recent-notes-heading"
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="recent-notes-heading"
          className="text-base font-semibold tracking-tight"
        >
          Recent Notes
        </h2>
        <Link
          href={notesHref}
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          All Notes
        </Link>
      </div>

      {notes.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          No notes yet. Capture study reminders or lesson notes.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {notes.map((note) => (
            <li
              key={note.id}
              className="rounded-lg border border-border bg-surface-muted/40 p-3.5 text-sm"
            >
              <p className="leading-relaxed text-foreground">
                {truncateNotePreview(note.body)}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                {note.courseTitle ? (
                  <span className="font-medium text-foreground/80">
                    {note.courseTitle}
                  </span>
                ) : null}
                {note.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium ring-1 ring-border"
                  >
                    #{tag.name}
                  </span>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
