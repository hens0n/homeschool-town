"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { getCourseColorMeta } from "@/domain/course-options";
import type { CalendarLessonChip as CalendarLessonChipData } from "@/server/calendar";
import {
  moveLessonNextDayAction,
  rescheduleLessonDateAction,
  setLessonSkippedAction,
} from "@/server/calendar-actions";

export function CalendarLessonChip({
  chip,
}: {
  chip: CalendarLessonChipData;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState(chip.dueDate);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleToggleSkip() {
    setError(null);
    startTransition(async () => {
      try {
        await setLessonSkippedAction({
          lessonId: chip.id,
          skipped: !chip.skipped,
        });
        setMenuOpen(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update lesson");
      }
    });
  }

  function handleMoveNextDay() {
    setError(null);
    startTransition(async () => {
      try {
        await moveLessonNextDayAction(chip.id);
        setMenuOpen(false);
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not move lesson");
      }
    });
  }

  function openReschedule() {
    setNewDate(chip.dueDate);
    setError(null);
    setMenuOpen(false);
    setRescheduleOpen(true);
  }

  function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate) {
      setError("Enter a valid date");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleLessonDateAction({
          lessonId: chip.id,
          dueDate: newDate,
        });
        setRescheduleOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lesson",
        );
      }
    });
  }

  const colorMeta = getCourseColorMeta(chip.courseColor);

  return (
    <div
      className={`relative flex items-center gap-0.5 rounded text-xs font-medium ${colorMeta.chipClass}`}
    >
      <Link
        href={chip.href}
        className={`min-w-0 flex-1 truncate px-1.5 py-0.5 ${colorMeta.chipLinkHoverClass}`}
      >
        {chip.courseTitle}: {chip.title}
      </Link>
      <button
        type="button"
        aria-label={`Actions for ${chip.title}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`shrink-0 rounded px-1 py-0.5 ${colorMeta.chipButtonClass}`}
      >
        ⋯
      </button>

      {menuOpen ? (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30"
          />
          <div
            role="menu"
            aria-label={`Lesson actions for ${chip.title}`}
            className="absolute right-0 top-full z-40 mt-1 w-44 rounded-lg border border-border-strong bg-surface py-1 text-left text-xs text-foreground shadow-[var(--shadow-popover)]"
          >
            <Link
              role="menuitem"
              href={chip.href}
              onClick={() => setMenuOpen(false)}
              className="block px-3 py-1.5 hover:bg-surface-muted"
            >
              Go to Lesson
            </Link>
            <button
              type="button"
              role="menuitem"
              disabled={isPending}
              onClick={handleToggleSkip}
              className="block w-full px-3 py-1.5 text-left hover:bg-surface-muted disabled:opacity-50"
            >
              {chip.skipped ? "Unskip" : "Skip"}
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isPending}
              onClick={handleMoveNextDay}
              className="block w-full px-3 py-1.5 text-left hover:bg-surface-muted disabled:opacity-50"
            >
              Move to Next Day
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={isPending}
              onClick={openReschedule}
              className="block w-full px-3 py-1.5 text-left hover:bg-surface-muted disabled:opacity-50"
            >
              Reschedule
            </button>
          </div>
        </>
      ) : null}

      {rescheduleOpen ? (
        <div
          role="dialog"
          aria-label="Reschedule Lesson"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 text-foreground backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-border-strong bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-base font-semibold tracking-tight">
              Reschedule Lesson
            </h2>
            <p className="mt-1 text-xs text-muted">
              {chip.courseTitle}: {chip.title}
            </p>
            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor={`reschedule-date-${chip.id}`}
                  className="block text-sm font-medium"
                >
                  New Date
                </label>
                <input
                  id={`reschedule-date-${chip.id}`}
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="ui-input mt-1"
                />
              </div>

              {error ? (
                <p className="text-sm text-danger">{error}</p>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRescheduleOpen(false)}
                  className="ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="ui-btn-primary"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
