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
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="recent-notes-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Recent Notes
        </h2>
        <Link
          href={notesHref}
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          All Notes
        </Link>
      </div>

      {notes.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No notes yet. Capture study reminders or lesson notes.
        </p>
      ) : (
        <ul className="mt-3 space-y-3 text-sm">
          {notes.map((note) => (
            <li
              key={note.id}
              className="border-b border-black/5 pb-2.5 last:border-0 last:pb-0 dark:border-white/5"
            >
              <p className="text-foreground">{truncateNotePreview(note.body)}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-black/60 dark:text-white/60">
                {note.courseTitle ? <span>{note.courseTitle}</span> : null}
                {note.tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded bg-black/5 px-1.5 py-0.5 dark:bg-white/10"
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
