"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CalendarEventChip } from "@/server/calendar";
import {
  deleteCalendarEventAction,
  updateCalendarEventAction,
} from "@/server/calendar-actions";

type StudentOption = {
  id: string;
  name: string;
};

export function CalendarEventPill({
  event,
  students,
}: {
  event: CalendarEventChip;
  students?: StudentOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(event.title);
  const [eventDate, setEventDate] = useState(event.eventDate);
  const [studentUserId, setStudentUserId] = useState(
    event.studentUserId ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle(event.title);
    setEventDate(event.eventDate);
    setStudentUserId(event.studentUserId ?? "");
    setError(null);
    setOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await updateCalendarEventAction({
          eventId: event.id,
          title: title.trim(),
          eventDate,
          studentUserId: studentUserId || null,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not update event",
        );
      }
    });
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      try {
        await deleteCalendarEventAction(event.id);
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not delete event",
        );
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="block w-full truncate rounded bg-indigo-50 px-1.5 py-0.5 text-left text-xs font-medium text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-200 dark:hover:bg-indigo-900"
      >
        {event.title}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Edit Event"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 text-foreground"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">Edit Event</h2>
            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor={`edit-event-title-${event.id}`}
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id={`edit-event-title-${event.id}`}
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor={`edit-event-date-${event.id}`}
                  className="block text-sm font-medium"
                >
                  Date
                </label>
                <input
                  id={`edit-event-date-${event.id}`}
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              {students && students.length > 0 ? (
                <div>
                  <label
                    htmlFor={`edit-event-student-${event.id}`}
                    className="block text-sm font-medium"
                  >
                    Assign to
                  </label>
                  <select
                    id={`edit-event-student-${event.id}`}
                    value={studentUserId}
                    onChange={(e) => setStudentUserId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="">All Students</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleDelete}
                  className="rounded-md border border-red-300 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-400"
                >
                  Delete
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
