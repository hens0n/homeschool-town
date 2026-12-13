"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCalendarEventAction } from "@/server/calendar-actions";

type StudentOption = {
  id: string;
  name: string;
};

type AddEventButtonProps = {
  defaultDate: string;
  students?: StudentOption[];
  defaultStudentId?: string | null;
};

export function AddEventButton({
  defaultDate,
  students,
  defaultStudentId,
}: AddEventButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState(defaultDate);
  const [studentUserId, setStudentUserId] = useState(defaultStudentId ?? "");
  const [color, setColor] = useState<"indigo" | "emerald" | "amber" | "rose">(
    "indigo",
  );
  const [recurrence, setRecurrence] = useState<"never" | "daily" | "weekly">(
    "never",
  );
  const [shiftLessons, setShiftLessons] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle("");
    setEventDate(defaultDate);
    setStudentUserId(defaultStudentId ?? "");
    setColor("indigo");
    setRecurrence("never");
    setShiftLessons(false);
    setError(null);
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Title is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await createCalendarEventAction({
          title: title.trim(),
          eventDate,
          studentUserId: studentUserId || null,
          color,
          recurrence,
          shiftLessons,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not save event",
        );
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
      >
        Add Event
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Add New Event"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Add New Event
            </h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="event-title"
                  className="block text-sm font-medium"
                >
                  Title
                </label>
                <input
                  id="event-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="event-date"
                  className="block text-sm font-medium"
                >
                  Date
                </label>
                <input
                  id="event-date"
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
                    htmlFor="event-student"
                    className="block text-sm font-medium"
                  >
                    Assign to
                  </label>
                  <select
                    id="event-student"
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="event-color"
                    className="block text-sm font-medium"
                  >
                    Event Color
                  </label>
                  <select
                    id="event-color"
                    value={color}
                    onChange={(e) =>
                      setColor(
                        e.target.value as
                          | "indigo"
                          | "emerald"
                          | "amber"
                          | "rose",
                      )
                    }
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="indigo">Indigo</option>
                    <option value="emerald">Emerald</option>
                    <option value="amber">Amber</option>
                    <option value="rose">Rose</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="event-recurrence"
                    className="block text-sm font-medium"
                  >
                    Repeats
                  </label>
                  <select
                    id="event-recurrence"
                    value={recurrence}
                    onChange={(e) =>
                      setRecurrence(
                        e.target.value as "never" | "daily" | "weekly",
                      )
                    }
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="never">Never</option>
                    <option value="daily">Daily (5 days)</option>
                    <option value="weekly">Weekly (4 weeks)</option>
                  </select>
                </div>
              </div>

              {students && students.length > 0 ? (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={shiftLessons}
                    onChange={(e) => setShiftLessons(e.target.checked)}
                  />
                  <span>Shift lessons off this day</span>
                </label>
              ) : null}

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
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
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
