"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { SchoolYearItem } from "@/server/school-years";
import {
  createSchoolYearAction,
  deleteSchoolYearAction,
  setActiveSchoolYearAction,
} from "@/server/school-year-actions";

export function SchoolYearsSection({
  schoolYears,
}: {
  schoolYears: SchoolYearItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("2026-08-17");
  const [endDate, setEndDate] = useState("2027-05-28");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setName("");
    setError(null);
    setOpen(true);
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await createSchoolYearAction({
          name: name.trim(),
          startDate,
          endDate,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not create school year",
        );
      }
    });
  }

  function handleSetActive(id: string) {
    startTransition(async () => {
      await setActiveSchoolYearAction(id);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteSchoolYearAction(id);
      router.refresh();
    });
  }

  return (
    <section aria-label="School Years" className="ui-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          School Years
        </h2>
        <button
          type="button"
          onClick={openDialog}
          className="ui-btn-primary h-8 px-3 text-xs"
        >
          Add School Year
        </button>
      </div>

      {schoolYears.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          No school years yet. Add a school year before assigning courses to
          students.
        </p>
      ) : (
        <ul className="mt-3.5 divide-y divide-border overflow-hidden rounded-lg border border-border text-sm">
          {schoolYears.map((sy) => (
            <li
              key={sy.id}
              className="flex flex-wrap items-center justify-between gap-3 bg-surface-muted/35 px-3.5 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">
                    {sy.name}
                  </span>
                  {sy.isActive ? (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success">
                      Active
                    </span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs tabular-nums text-muted">
                  {sy.startDate} to {sy.endDate}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {!sy.isActive ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSetActive(sy.id)}
                    className="ui-btn-secondary h-7 px-2.5 text-xs"
                  >
                    Set Active
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(sy.id)}
                  className="inline-flex h-7 items-center rounded-md border border-danger/30 bg-surface px-2.5 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div
          role="dialog"
          aria-label="Add School Year"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-lg font-semibold tracking-tight">
              Add School Year
            </h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="school-year-name"
                  className="block text-sm font-medium"
                >
                  Name
                </label>
                <input
                  id="school-year-name"
                  type="text"
                  required
                  placeholder="e.g. 2027–2028"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="ui-input mt-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="school-year-start"
                    className="block text-sm font-medium"
                  >
                    Start Date
                  </label>
                  <input
                    id="school-year-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="ui-input mt-1.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="school-year-end"
                    className="block text-sm font-medium"
                  >
                    End Date
                  </label>
                  <input
                    id="school-year-end"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="ui-input mt-1.5"
                  />
                </div>
              </div>

              {error ? (
                <p className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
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
                  Save School Year
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
