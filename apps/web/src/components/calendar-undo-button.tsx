"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { undoLastCalendarOperationAction } from "@/server/calendar-actions";

export function CalendarUndoButton({
  lastOperationLabel,
}: {
  lastOperationLabel: string | null;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!lastOperationLabel && !status) return null;

  function handleUndo() {
    setStatus(null);
    startTransition(async () => {
      const res = await undoLastCalendarOperationAction();
      if (res.ok) {
        setStatus(`Undid: ${res.undoneLabel} (${res.restoredCount} lessons restored)`);
        router.refresh();
      } else {
        setStatus(res.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      {lastOperationLabel ? (
        <button
          type="button"
          disabled={isPending}
          onClick={handleUndo}
          title={`Undo ${lastOperationLabel}`}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          {isPending ? "Undoing…" : "Undo Reschedule"}
        </button>
      ) : null}
      {status ? (
        <span role="status" className="text-xs text-black/60 dark:text-white/60">
          {status}
        </span>
      ) : null}
    </div>
  );
}
