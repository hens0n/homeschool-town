"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  connectStudentCoopAction,
  disconnectStudentCoopAction,
  requestStudentAheReviewAction,
  toggleStudentAheAction,
} from "@/server/profile-actions";

export function StudentCoopAheSection({
  studentId,
  initialCoopCode,
  initialCoopName,
  initialAheEnrolled,
  initialAheReviewRequestedAt,
}: {
  studentId: string;
  initialCoopCode: string | null;
  initialCoopName: string | null;
  initialAheEnrolled: boolean;
  initialAheReviewRequestedAt: string | null;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [coopCode, setCoopCode] = useState(initialCoopCode);
  const [coopName, setCoopName] = useState(initialCoopName);
  const [aheEnrolled, setAheEnrolled] = useState(initialAheEnrolled);
  const [aheReviewRequestedAt, setAheReviewRequestedAt] = useState(
    initialAheReviewRequestedAt,
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="mt-8 grid gap-6 md:grid-cols-2">
      <section
        aria-labelledby="coop-link-heading"
        className="rounded-lg border border-border p-5 text-sm"
      >
        <h2
          id="coop-link-heading"
          className="text-base font-semibold tracking-tight"
        >
          School / Co-op Link
        </h2>
        {coopCode ? (
          <div className="mt-3 space-y-3">
            <p>
              Linked to <strong>{coopName ?? coopCode}</strong> (code{" "}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">
                {coopCode}
              </code>
              ).
            </p>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setStatusMessage(null);
                startTransition(async () => {
                  const res = await disconnectStudentCoopAction(studentId);
                  if (res.ok) {
                    setCoopCode(null);
                    setCoopName(null);
                    setStatusMessage("Disconnected from school/co-op.");
                    router.refresh();
                  }
                });
              }}
              className="rounded-md border border-border-strong px-3 py-1.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-50"
            >
              Disconnect
            </button>
          </div>
        ) : (
          <form
            className="mt-3 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setStatusMessage(null);
              startTransition(async () => {
                const res = await connectStudentCoopAction({ studentId, code });
                if (res.ok) {
                  setCoopCode(code.trim().toUpperCase());
                  setCoopName(res.coopName);
                  setCode("");
                  setStatusMessage(`Linked to ${res.coopName}.`);
                  router.refresh();
                } else {
                  setStatusMessage(res.error);
                }
              });
            }}
          >
            <div className="flex-1 min-w-40">
              <label
                htmlFor="coop-code-input"
                className="block text-xs font-medium text-muted"
              >
                School / Co-op Code
              </label>
              <input
                id="coop-code-input"
                type="text"
                placeholder="e.g. COOP-2026"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={isPending || code.trim().length === 0}
              className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-40"
            >
              Link
            </button>
          </form>
        )}
      </section>

      <section
        aria-labelledby="ahe-heading"
        className="rounded-lg border border-border p-5 text-sm"
      >
        <h2
          id="ahe-heading"
          className="text-base font-semibold tracking-tight"
        >
          Accreditation Program
        </h2>
        <p className="mt-1 text-muted">
          Track accreditation enrollment and request official grade reviews.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aheEnrolled}
              disabled={isPending}
              onChange={(e) => {
                const next = e.target.checked;
                setAheEnrolled(next);
                setStatusMessage(null);
                startTransition(async () => {
                  await toggleStudentAheAction({ studentId, enrolled: next });
                  setStatusMessage(
                    next
                      ? "Enrolled in accreditation program."
                      : "Removed from accreditation program.",
                  );
                  router.refresh();
                });
              }}
            />
            <span>Enrolled in accreditation program</span>
          </label>
          {aheEnrolled ? (
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                setStatusMessage(null);
                startTransition(async () => {
                  const res = await requestStudentAheReviewAction(studentId);
                  if (res.ok) {
                    setAheReviewRequestedAt(res.requestedAt);
                    setStatusMessage("Accreditation grade review requested.");
                    router.refresh();
                  }
                });
              }}
              className="rounded-md border border-border-strong px-3 py-1.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-50"
            >
              Request Grade Review
            </button>
          ) : null}
        </div>
        {aheReviewRequestedAt ? (
          <p className="mt-2 text-xs text-muted">
            Last review requested {aheReviewRequestedAt.slice(0, 10)}
          </p>
        ) : null}
      </section>

      {statusMessage ? (
        <p
          role="status"
          className="text-xs font-medium text-emerald-700 dark:text-emerald-300 md:col-span-2"
        >
          {statusMessage}
        </p>
      ) : null}
    </div>
  );
}
