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
    <section aria-label="School Years" className="mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">School Years</h2>
        <button
          type="button"
          onClick={openDialog}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
        >
          Add School Year
        </button>
      </div>

      {schoolYears.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No school years yet. Add a school year before assigning courses to
          students.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/10">
          {schoolYears.map((sy) => (
            <li
              key={sy.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{sy.name}</span>
                  {sy.isActive ? (
                    <span className="rounded-full bg-green-600/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                      Active
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-black/60 dark:text-white/60">
                  {sy.startDate} to {sy.endDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!sy.isActive ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSetActive(sy.id)}
                    className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Set Active
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(sy.id)}
                  className="rounded-md border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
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
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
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
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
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
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>
              </div>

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
