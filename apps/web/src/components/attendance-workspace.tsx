"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  ATTENDANCE_STATUSES,
  attendanceStatusLabel,
  buildAttendanceHeatmapMonths,
  formatAttendanceHours,
  type AttendanceStatus,
  type AttendanceSummary,
  type HeatmapDayCell,
} from "@/domain/attendance";
import type { AttendanceRecordDto } from "@/server/attendance";
import {
  deleteAttendanceAction,
  markAllPresentAction,
  updateAttendanceTargetsAction,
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
  loggedTodayByStudent?: Record<
    string,
    { status: AttendanceStatus; instructionalMinutes: number }
  >;
  exportHref: string;
};

const DOW_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

function defaultHoursForStudent(
  studentId: string,
  suggestedMinutesByStudent: Record<string, number>,
  loggedTodayByStudent?: Record<
    string,
    { status: AttendanceStatus; instructionalMinutes: number }
  >,
): string {
  const logged = loggedTodayByStudent?.[studentId];
  if (logged && logged.status === "present" && logged.instructionalMinutes > 0) {
    return String(Math.round((logged.instructionalMinutes / 60) * 10) / 10);
  }
  const mins = suggestedMinutesByStudent[studentId] ?? 0;
  return mins > 0 ? String(Math.round((mins / 60) * 10) / 10) : "4";
}

function heatmapCellClass(cell: HeatmapDayCell, selected: boolean): string {
  const ring = selected
    ? "ring-2 ring-accent ring-offset-1 ring-offset-surface"
    : cell.isToday
      ? "ring-1 ring-accent"
      : "";

  if (cell.intensity === "full") {
    return `bg-success text-white font-semibold ${ring}`;
  }
  if (cell.intensity === "present") {
    return `bg-success-soft text-success font-semibold ${ring}`;
  }
  if (cell.intensity === "sick_excused") {
    return `bg-warning-soft text-warning font-semibold ${ring}`;
  }
  if (cell.intensity === "holiday") {
    return `bg-accent-soft text-accent font-semibold ${ring}`;
  }
  if (cell.intensity === "absent") {
    return `bg-danger-soft text-danger font-semibold ${ring}`;
  }
  if (cell.isWeekend) {
    return `text-muted/45 hover:bg-surface-muted/60 ${ring}`;
  }
  if (cell.isFuture) {
    return `bg-surface-muted/50 text-muted/60 hover:bg-surface-muted ${ring}`;
  }
  return `bg-surface-muted/80 text-muted hover:bg-surface-muted ${ring}`;
}

export function AttendanceWorkspace({
  students,
  selectedStudentId,
  todayISO,
  records,
  summary,
  suggestedMinutesByStudent,
  loggedTodayByStudent = {},
  exportHref,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultStudentId = selectedStudentId ?? students[0]?.id ?? "";
  const [studentUserId, setStudentUserId] = useState(defaultStudentId);
  const [recordDate, setRecordDate] = useState(todayISO);
  const [status, setStatus] = useState<AttendanceStatus>("present");
  const [hours, setHours] = useState(() =>
    defaultHoursForStudent(
      defaultStudentId,
      suggestedMinutesByStudent,
      loggedTodayByStudent,
    ),
  );
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visibleStudents = useMemo(
    () =>
      selectedStudentId
        ? students.filter((s) => s.id === selectedStudentId)
        : students,
    [selectedStudentId, students],
  );

  const [quickHoursByStudent, setQuickHoursByStudent] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      students.map((s) => [
        s.id,
        defaultHoursForStudent(
          s.id,
          suggestedMinutesByStudent,
          loggedTodayByStudent,
        ),
      ]),
    ),
  );

  const [editingTargets, setEditingTargets] = useState(false);
  const [targetDaysInput, setTargetDaysInput] = useState(
    String(summary.targetDays),
  );
  const [targetHoursInput, setTargetHoursInput] = useState(
    String(summary.targetHours),
  );
  const [heatmapMonthsCount, setHeatmapMonthsCount] = useState<3 | 6>(3);

  const heatmapMonths = useMemo(
    () => buildAttendanceHeatmapMonths(records, todayISO, heatmapMonthsCount),
    [records, todayISO, heatmapMonthsCount],
  );

  const suggestedMins = suggestedMinutesByStudent[studentUserId] ?? 0;

  function handleMarkAllPresent() {
    if (visibleStudents.length === 0) return;
    setError(null);
    setMessage(null);
    const entries = visibleStudents.map((s) => {
      const parsed = Number.parseFloat(quickHoursByStudent[s.id] ?? "4");
      const mins =
        Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 60) : 240;
      return { studentUserId: s.id, instructionalMinutes: mins };
    });

    startTransition(async () => {
      const res = await markAllPresentAction({
        recordDate: todayISO,
        entries,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage(
        `Marked ${res.count} ${res.count === 1 ? "student" : "students"} present for ${todayISO}.`,
      );
      router.refresh();
    });
  }

  function handleSaveTargets(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const days = Number.parseInt(targetDaysInput, 10);
    const hrs = Number.parseInt(targetHoursInput, 10);
    if (!Number.isFinite(days) || days < 1 || days > 365) {
      setError("Annual days goal must be between 1 and 365.");
      return;
    }
    if (!Number.isFinite(hrs) || hrs < 1 || hrs > 4000) {
      setError("Annual instructional hours goal must be between 1 and 4000.");
      return;
    }
    startTransition(async () => {
      const res = await updateAttendanceTargetsAction({
        targetDays: days,
        targetHours: hrs,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setEditingTargets(false);
      setMessage(`Updated state compliance goals (${days} days · ${hrs}h).`);
      router.refresh();
    });
  }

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

  function handleSelectHeatmapDate(iso: string) {
    setRecordDate(iso);
    const existing = records.find(
      (r) => r.recordDate === iso && r.studentUserId === studentUserId,
    );
    if (existing) {
      setStatus(existing.status);
      setHours(
        existing.status === "present"
          ? String(Math.round((existing.instructionalMinutes / 60) * 10) / 10)
          : "0",
      );
      setNotes(existing.notes ?? "");
    } else {
      setStatus("present");
      setNotes("");
    }
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteAttendanceAction(id);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {visibleStudents.length > 0 ? (
        <section
          aria-label="Quick Daily Attendance"
          className="ui-card border-accent/25 bg-accent-soft/35 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                One-Click Daily Attendance — {todayISO}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Pre-filled from completed lessons, study sessions, video time,
                and reading logs.
              </p>
            </div>
            <button
              type="button"
              disabled={isPending}
              onClick={handleMarkAllPresent}
              className="ui-btn-primary h-9 px-4 text-xs font-semibold"
            >
              {isPending
                ? "Saving…"
                : `Mark All Present (${visibleStudents.length})`}
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {visibleStudents.map((s) => {
              const logged = loggedTodayByStudent[s.id];
              const sug = suggestedMinutesByStudent[s.id] ?? 0;
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {s.name}
                      </span>
                      {logged ? (
                        <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">
                          Logged · {attendanceStatusLabel(logged.status)}
                        </span>
                      ) : (
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                          Not logged yet
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {sug > 0
                        ? `Suggested from today's work: ${formatAttendanceHours(sug)}`
                        : "Default daily target: 4h"}
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    <span>Hrs</span>
                    <input
                      type="number"
                      min="0"
                      max="24"
                      step="0.25"
                      aria-label={`Today hours for ${s.name}`}
                      value={quickHoursByStudent[s.id] ?? "4"}
                      onChange={(e) =>
                        setQuickHoursByStudent((prev) => ({
                          ...prev,
                          [s.id]: e.target.value,
                        }))
                      }
                      className="ui-input w-20 py-1 text-center text-xs tabular-nums"
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ui-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-wider text-muted">
              School Days
            </span>
            <button
              type="button"
              onClick={() => setEditingTargets((prev) => !prev)}
              className="text-[11px] font-medium text-accent hover:underline"
            >
              {editingTargets ? "Close Goals" : "Edit Goals"}
            </button>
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
          <div className="mt-1.5 text-xs text-muted">
            {summary.remainingDays} days to goal ({summary.progressPercent}%)
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Instructional Hours
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {summary.totalHours.toFixed(1)}h{" "}
            <span className="text-sm font-normal text-muted">
              / {summary.targetHours}h
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-success"
              style={{ width: `${summary.hoursProgressPercent}%` }}
            />
          </div>
          <div className="mt-1.5 text-xs text-muted">
            {summary.remainingHours.toFixed(1)}h to goal (
            {summary.hoursProgressPercent}%)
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

      {editingTargets ? (
        <form
          onSubmit={handleSaveTargets}
          className="ui-card flex flex-wrap items-end gap-4 p-4"
        >
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold text-foreground">
              State Compliance Targets
            </h3>
            <p className="text-xs text-muted">
              Customize annual required school days and instructional hours for
              your state or homeschool umbrella.
            </p>
          </div>
          <label className="block text-xs font-medium">
            <span className="text-muted">Days Goal</span>
            <input
              type="number"
              min={1}
              max={365}
              value={targetDaysInput}
              onChange={(e) => setTargetDaysInput(e.target.value)}
              className="ui-input mt-1 w-24"
              required
            />
          </label>
          <label className="block text-xs font-medium">
            <span className="text-muted">Hours Goal</span>
            <input
              type="number"
              min={1}
              max={4000}
              value={targetHoursInput}
              onChange={(e) => setTargetHoursInput(e.target.value)}
              className="ui-input mt-1 w-28"
              required
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEditingTargets(false)}
              className="ui-btn-secondary h-9 px-3 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-xs"
            >
              Save Goals
            </button>
          </div>
        </form>
      ) : null}

      <section aria-label="Attendance Heatmap" className="ui-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Attendance Heatmap
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Click any date to select it in the daily log form below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-success" />
              4.5h+ Full
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-success-soft ring-1 ring-inset ring-success/30" />
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-warning-soft ring-1 ring-inset ring-warning/30" />
              Sick/Excused
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-accent-soft ring-1 ring-inset ring-accent/30" />
              Holiday
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-danger-soft ring-1 ring-inset ring-danger/30" />
              Absent
            </span>
            <div className="inline-flex rounded-lg border border-border bg-surface-muted/70 p-0.5">
              <button
                type="button"
                onClick={() => setHeatmapMonthsCount(3)}
                className={
                  heatmapMonthsCount === 3
                    ? "rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-xs"
                    : "rounded-md px-2 py-0.5 text-[11px] font-medium text-muted hover:text-foreground"
                }
              >
                3 mo
              </button>
              <button
                type="button"
                onClick={() => setHeatmapMonthsCount(6)}
                className={
                  heatmapMonthsCount === 6
                    ? "rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold text-foreground shadow-xs"
                    : "rounded-md px-2 py-0.5 text-[11px] font-medium text-muted hover:text-foreground"
                }
              >
                6 mo
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {heatmapMonths.map((month) => (
            <div
              key={`${month.year}-${month.monthIndex}`}
              className="rounded-lg border border-border bg-surface-muted/30 p-3.5"
            >
              <div className="mb-2.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {month.label}
                </span>
                <span className="tabular-nums text-muted">
                  {month.presentDays}d · {month.totalHours}h
                </span>
              </div>
              <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-muted">
                {DOW_LABELS.map((d, idx) => (
                  <span key={`${d}-${idx}`}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: month.leadingBlanks }).map((_, i) => (
                  <span key={`blank-${i}`} aria-hidden="true" />
                ))}
                {month.days.map((cell) => {
                  const titleParts = [cell.iso];
                  if (cell.status) {
                    titleParts.push(attendanceStatusLabel(cell.status));
                  }
                  if (cell.totalMinutes > 0) {
                    titleParts.push(formatAttendanceHours(cell.totalMinutes));
                  }
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      title={titleParts.join(" · ")}
                      aria-label={`Select ${cell.iso}`}
                      onClick={() => handleSelectHeatmapDate(cell.iso)}
                      className={`flex h-6 items-center justify-center rounded-sm text-[11px] tabular-nums transition-colors ${heatmapCellClass(cell, recordDate === cell.iso)}`}
                    >
                      {cell.dayNumber}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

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
