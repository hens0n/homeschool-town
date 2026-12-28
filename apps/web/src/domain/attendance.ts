import { formatCsv } from "@/domain/csv";

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "sick",
  "holiday",
  "excused",
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export const DEFAULT_ANNUAL_SCHOOL_DAYS_TARGET = 180;

export function isAttendanceStatus(value: string): value is AttendanceStatus {
  return (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

export function attendanceStatusLabel(status: AttendanceStatus): string {
  switch (status) {
    case "present":
      return "Present";
    case "absent":
      return "Absent";
    case "sick":
      return "Sick";
    case "holiday":
      return "Holiday";
    case "excused":
      return "Excused";
  }
}

export function attendanceCountsAsSchoolDay(status: AttendanceStatus): boolean {
  return status === "present";
}

export type AttendanceRecordSummaryInput = {
  recordDate: string;
  studentName: string;
  status: AttendanceStatus;
  instructionalMinutes: number;
  notes: string | null;
};

export type AttendanceSummary = {
  presentDays: number;
  absentDays: number;
  sickDays: number;
  holidayDays: number;
  excusedDays: number;
  totalMinutes: number;
  totalHours: number;
  targetDays: number;
  remainingDays: number;
  progressPercent: number;
};

export function summarizeAttendance(
  records: ReadonlyArray<{
    status: AttendanceStatus;
    instructionalMinutes: number;
  }>,
  targetDays: number = DEFAULT_ANNUAL_SCHOOL_DAYS_TARGET,
): AttendanceSummary {
  let presentDays = 0;
  let absentDays = 0;
  let sickDays = 0;
  let holidayDays = 0;
  let excusedDays = 0;
  let totalMinutes = 0;

  for (const r of records) {
    if (r.status === "present") {
      presentDays += 1;
      totalMinutes += Math.max(0, r.instructionalMinutes);
    } else if (r.status === "absent") {
      absentDays += 1;
    } else if (r.status === "sick") {
      sickDays += 1;
    } else if (r.status === "holiday") {
      holidayDays += 1;
    } else if (r.status === "excused") {
      excusedDays += 1;
    }
  }

  const safeTarget = Math.max(1, targetDays);
  const remainingDays = Math.max(0, safeTarget - presentDays);
  const progressPercent = Math.min(
    100,
    Math.round((presentDays / safeTarget) * 100),
  );
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

  return {
    presentDays,
    absentDays,
    sickDays,
    holidayDays,
    excusedDays,
    totalMinutes,
    totalHours,
    targetDays: safeTarget,
    remainingDays,
    progressPercent,
  };
}

export function formatAttendanceHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function attendanceCsv(records: AttendanceRecordSummaryInput[]): string {
  return formatCsv(
    ["Date", "Student", "Status", "Hours", "Minutes", "Notes"],
    records.map((r) => [
      r.recordDate,
      r.studentName,
      attendanceStatusLabel(r.status),
      String(Math.round((Math.max(0, r.instructionalMinutes) / 60) * 100) / 100),
      String(Math.max(0, r.instructionalMinutes)),
      r.notes ?? "",
    ]),
  );
}
