"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ParentHelpRequestDto } from "@/server/help-requests";
import { resolveLessonHelpAction } from "@/server/today-actions";

export function HelpRequestsWidget({
  requests,
}: {
  requests: ParentHelpRequestDto[];
}) {
  const router = useRouter();
  const [replyById, setReplyById] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  if (requests.length === 0) return null;

  function handleResolve(requestId: string) {
    startTransition(async () => {
      await resolveLessonHelpAction({
        requestId,
        parentReply: replyById[requestId] ?? null,
      });
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="student-help-requests-heading"
      className="ui-card mt-5 border-warning/35 bg-warning-soft/25 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-warning"
          />
          <h2
            id="student-help-requests-heading"
            className="text-base font-semibold tracking-tight text-foreground"
          >
            Student Help Requests ({requests.length})
          </h2>
        </div>
        <span className="text-xs text-muted">
          Flagged directly from Student Today or lesson pages
        </span>
      </div>

      <ul className="mt-4 space-y-3">
        {requests.map((req) => (
          <li
            key={req.id}
            className="rounded-lg border border-border bg-surface p-4 text-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">
                  {req.studentName}
                  <span className="ml-2 text-xs font-normal text-muted">
                    {req.courseTitle
                      ? `${req.courseTitle}${req.lessonTitle ? ` · ${req.lessonTitle}` : ""}`
                      : req.lessonTitle ?? "General"}
                    {" · "}
                    {req.createdAtISO}
                  </span>
                </p>
                <p className="mt-1 text-sm text-foreground/90">
                  “{req.message}”
                </p>
              </div>
              <Link
                href={req.href}
                className="shrink-0 rounded-md bg-surface-muted px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
              >
                Open Lesson →
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={replyById[req.id] ?? ""}
                onChange={(e) =>
                  setReplyById((prev) => ({
                    ...prev,
                    [req.id]: e.target.value,
                  }))
                }
                placeholder="Optional reply or hint for student…"
                className="ui-input flex-1 text-xs"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleResolve(req.id)}
                className="ui-btn-primary h-8 px-3 text-xs"
              >
                {isPending ? "Saving…" : "Reply & Resolve"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
