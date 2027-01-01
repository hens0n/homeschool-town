"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { requestLessonHelpAction } from "@/server/today-actions";

export function LessonHelpButton({
  courseId,
  lessonId,
  lessonTitle,
}: {
  courseId: string;
  lessonId: string;
  lessonTitle: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const res = await requestLessonHelpAction({
        courseId,
        lessonId,
        message,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage("");
      setOpen(false);
      setStatus("Help request sent to your parent.");
      router.refresh();
    });
  }

  return (
    <div className="inline-flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setError(null);
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-warning/35 bg-warning-soft/80 px-3 py-1.5 text-xs font-semibold text-warning transition-colors hover:bg-warning-soft"
      >
        Ask Parent for Help
      </button>
      {status ? (
        <span role="status" className="text-xs font-medium text-success">
          {status}
        </span>
      ) : null}

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Ask parent for help on ${lessonTitle}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Ask Parent for Help
            </h2>
            <p className="mt-1 text-xs text-muted">{lessonTitle}</p>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe which question or step you are stuck on…"
                className="ui-input"
              />
              {error ? (
                <p role="alert" className="text-xs text-danger">
                  {error}
                </p>
              ) : null}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="ui-btn-primary"
                >
                  {isPending ? "Sending…" : "Send Help Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
