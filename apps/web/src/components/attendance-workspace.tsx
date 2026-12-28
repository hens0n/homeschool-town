"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ATTENDANCE_STATUSES,
  attendanceStatusLabel,
  formatAttendanceHours,
  type AttendanceStatus,
  type AttendanceSummary,
} from "@/domain/attendance";
import type { AttendanceRecordDto } from "@/server/attendance";
import {
  deleteAttendanceAction,
  upsertAttendanceAction,
} from "@/server/attendance-actions";
import type { HouseholdStudent } from "@/server/profile";

type Props = {
  students: HouseholdStudent[];
  selectedStudentId: string | null;
  todayISO: string;
  records: AttendanceRecordDto[];
  summary: AttendanceSummary;
  suggestedMinutesByStudent: Record<string, number>;
  exportHref: string;
};

export function AttendanceWorkspace({
  students,
  selectedStudentId,
  todayISO,
  records,
  summary,
  suggestedMinutesByStudent,
  exportHref,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultStudentId = selectedStudentId ?? students[0]?.id ?? "";
  const [studentUserId, setStudentUserId] = useState(defaultStudentId);
  const [recordDate, setRecordDate] = useState(todayISO);
  const [status, setStatus] = useState<AttendanceStatus>("present");
  const [hours, setHours] = useState(() => {
    const mins = suggestedMinutesByStudent[defaultStudentId] ?? 0;
    return mins > 0 ? String(Math.round((mins / 60) * 10) / 10) : "4";
  });
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const suggestedMins = suggestedMinutesByStudent[studentUserId] ?? 0;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const parsedHours = Number.parseFloat(hours);
    const instructionalMinutes =
      status === "present" && Number.isFinite(parsedHours) && parsedHours >= 0
        ? Math.round(parsedHours * 60)
        : 0;

    startTransition(async () => {
      const res = await upsertAttendanceAction({
        studentUserId,
        recordDate,
        status,
        instructionalMinutes,
        notes: notes.trim() || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setNotes("");
      setMessage(`Saved attendance for ${recordDate}.`);
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteAttendanceAction(id);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            School Days
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {summary.presentDays}{" "}
            <span className="text-sm font-normal text-muted">
              / {summary.targetDays}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${summary.progressPercent}%` }}
            />
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Instructional Hours
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {summary.totalHours.toFixed(1)}h
          </div>
          <div className="mt-1 text-xs text-muted">
            {summary.remainingDays} days to target
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Sick / Excused
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {summary.sickDays + summary.excusedDays}
          </div>
          <div className="mt-1 text-xs text-muted">
            {summary.sickDays} sick · {summary.excusedDays} excused
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Holidays / Absent
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {summary.holidayDays + summary.absentDays}
          </div>
          <div className="mt-1 text-xs text-muted">
            {summary.holidayDays} holiday · {summary.absentDays} absent
          </div>
        </div>
      </div>

      {students.length === 0 ? (
        <p className="ui-card p-5 text-sm text-muted">
          Add a student on the Profile page to start tracking attendance.
        </p>
      ) : (
        <form onSubmit={handleSave} className="ui-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Log Daily Attendance</h2>
            <a
              href={exportHref}
              className="ui-btn-secondary px-3 py-1.5 text-xs font-medium"
            >
              Export Compliance CSV
            </a>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-xs font-medium">
              <span className="text-muted">Student</span>
              <select
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                className="ui-input mt-1 w-full"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              <span className="text-muted">Date</span>
              <input
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                className="ui-input mt-1 w-full"
                required
              />
            </label>
            <label className="block text-xs font-medium">
              <span className="text-muted">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
                className="ui-input mt-1 w-full"
              >
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {attendanceStatusLabel(s)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium">
              <span className="text-muted">Hours</span>
              <input
                type="number"
                min="0"
                max="24"
                step="0.25"
                disabled={status !== "present"}
                value={status === "present" ? hours : "0"}
                onChange={(e) => setHours(e.target.value)}
                className="ui-input mt-1 w-full disabled:opacity-50"
              />
            </label>
          </div>
          {suggestedMins > 0 && status === "present" ? (
            <p className="text-xs text-muted">
              Auto-suggested from today&apos;s completed work:{" "}
              <button
                type="button"
                onClick={() =>
                  setHours(String(Math.round((suggestedMins / 60) * 10) / 10))
                }
                className="font-medium text-accent hover:underline"
              >
                {formatAttendanceHours(suggestedMins)}
              </button>
            </p>
          ) : null}
          <div className="flex flex-wrap items-end gap-3">
            <label className="block flex-1 text-xs font-medium">
              <span className="text-muted">Notes (optional)</span>
              <input
                type="text"
                placeholder="e.g., Co-op day, lab work, doctor appointment"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="ui-input mt-1 w-full"
              />
            </label>
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-sm font-medium disabled:opacity-50"
            >
              {isPending ? "Saving…" : "Save Entry"}
            </button>
          </div>
          {message ? (
            <p role="status" className="text-xs font-medium text-success">
              {message}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="text-xs font-medium text-danger">
              {error}
            </p>
          ) : null}
        </form>
      )}

      <div className="ui-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/70 text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Date</th>
              <th className="px-4 py-2.5 font-semibold">Student</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Hours</th>
              <th className="px-4 py-2.5 font-semibold">Notes</th>
              <th className="px-4 py-2.5 font-semibold" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {records.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-muted"
                >
                  No attendance entries recorded yet.
                </td>
              </tr>
            ) : (
              records.map((r) => (
                <tr key={r.id} className="hover:bg-surface-muted/30">
                  <td className="px-4 py-2.5 tabular-nums">{r.recordDate}</td>
                  <td className="px-4 py-2.5 font-medium">{r.studentName}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={
                        r.status === "present"
                          ? "rounded-full bg-success-soft px-2 py-0.5 text-xs font-medium text-success"
                          : r.status === "sick" || r.status === "absent"
                            ? "rounded-full bg-danger-soft px-2 py-0.5 text-xs font-medium text-danger"
                            : "rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted"
                      }
                    >
                      {attendanceStatusLabel(r.status)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">
                    {r.status === "present"
                      ? formatAttendanceHours(r.instructionalMinutes)
                      : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-muted">{r.notes ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(r.id)}
                      className="text-xs text-danger hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
