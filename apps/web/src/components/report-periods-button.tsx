"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  DEFAULT_REPORT_PERIODS,
  type ReportPeriodDto,
} from "@/domain/gradebook";
import {
  createReportPeriodAction,
  deleteReportPeriodAction,
} from "@/server/report-periods-actions";

export function ReportPeriodsButton({
  courseId,
  periods = DEFAULT_REPORT_PERIODS,
  activePeriodId = null,
  activeTab = "graded",
}: {
  courseId?: string;
  periods?: ReportPeriodDto[];
  activePeriodId?: string | null;
  activeTab?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("2026-11-01");
  const [endDate, setEndDate] = useState("2026-11-30");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function buildPeriodHref(periodId: string | null): string {
    if (!courseId) return "#";
    const params = new URLSearchParams();
    if (activeTab && activeTab !== "graded") params.set("tab", activeTab);
    if (periodId) params.set("period", periodId);
    const qs = params.toString();
    return qs ? `/gradebook/${courseId}?${qs}` : `/gradebook/${courseId}`;
  }

  return (
    <div className="mt-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Show Report Periods
        </button>
        {activePeriodId && courseId ? (
          <Link
            href={buildPeriodHref(null)}
            className="text-xs font-medium text-black/60 hover:underline dark:text-white/60"
          >
            Clear Period Filter
          </Link>
        ) : null}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-label="Report Periods"
          className="mt-3 max-w-lg rounded-lg border border-black/10 p-4 dark:border-white/15"
        >
          <ul className="space-y-2">
            {periods.map((period) => (
              <li
                key={period.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  {period.name}{" "}
                  {!period.isDefault ? (
                    <span className="text-xs text-black/50 dark:text-white/50">
                      ({period.startDate} – {period.endDate})
                    </span>
                  ) : null}
                </span>
                <span className="flex items-center gap-2 text-xs">
                  {courseId ? (
                    <Link
                      href={buildPeriodHref(period.id)}
                      onClick={() => setOpen(false)}
                      className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      {activePeriodId === period.id ? "Active" : "Filter"}
                    </Link>
                  ) : null}
                  {!period.isDefault && courseId ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          await deleteReportPeriodAction(courseId, period.id);
                          router.refresh();
                        });
                      }}
                      className="font-medium text-red-600 hover:underline disabled:opacity-50 dark:text-red-400"
                    >
                      Delete
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>

          {courseId ? (
            <form
              className="mt-4 space-y-2 border-t border-black/10 pt-3 dark:border-white/10"
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                startTransition(async () => {
                  const res = await createReportPeriodAction({
                    courseId,
                    name,
                    startDate,
                    endDate,
                  });
                  if (!res.ok) {
                    setError(res.error);
                    return;
                  }
                  setName("");
                  router.refresh();
                });
              }}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-black/60 dark:text-white/60">
                Add Custom Period
              </p>
              <div className="grid gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  aria-label="Period Name"
                  placeholder="Quarter 1"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="rounded border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                />
                <input
                  type="date"
                  aria-label="Period Start Date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="rounded border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                />
                <input
                  type="date"
                  aria-label="Period End Date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="rounded border border-black/15 bg-background px-2 py-1 text-xs dark:border-white/20"
                />
              </div>
              {error ? (
                <p
                  role="alert"
                  className="text-xs text-red-600 dark:text-red-400"
                >
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-foreground px-3 py-1 text-xs font-medium text-background disabled:opacity-50"
              >
                {isPending ? "Adding…" : "Add Period"}
              </button>
            </form>
          ) : null}

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-3 font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Close
          </button>
        </div>
      ) : null}
    </div>
  );
}
