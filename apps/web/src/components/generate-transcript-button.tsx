"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { transcriptHref } from "@/domain/transcript";

type StudentOption = {
  id: string;
  name: string;
};

export function GenerateTranscriptButton({
  students,
}: {
  students: StudentOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [studentId, setStudentId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  function openDialog() {
    setSchoolName("");
    setStudentId("");
    setStartDate("");
    setEndDate("");
    setOpen(true);
  }

  const href = transcriptHref({
    studentId,
    schoolName,
    startDate,
    endDate,
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!href) return;
    setOpen(false);
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        Generate Transcript
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Generate Transcript"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Generate Transcript
            </h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="transcript-school"
                  className="block text-sm font-medium"
                >
                  School Name
                </label>
                <input
                  id="transcript-school"
                  type="text"
                  required
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="transcript-student"
                  className="block text-sm font-medium"
                >
                  Student
                </label>
                <select
                  id="transcript-student"
                  required
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  <option value="">Select Student</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="transcript-start"
                    className="block text-sm font-medium"
                  >
                    Start Date
                  </label>
                  <input
                    id="transcript-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="transcript-end"
                    className="block text-sm font-medium"
                  >
                    End Date
                  </label>
                  <input
                    id="transcript-end"
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>
              </div>

              {startDate && endDate && startDate > endDate ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  End date must be on or after start date.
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
                  disabled={!href}
                  className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                >
                  Print
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
