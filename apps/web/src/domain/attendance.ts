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
export const DEFAULT_ANNUAL_INSTRUCTIONAL_HOURS_TARGET = 900;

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
  targetHours: number;
  remainingHours: number;
  hoursProgressPercent: number;
};

export function summarizeAttendance(
  records: ReadonlyArray<{
    status: AttendanceStatus;
    instructionalMinutes: number;
  }>,
  targetDays: number = DEFAULT_ANNUAL_SCHOOL_DAYS_TARGET,
  targetHours: number = DEFAULT_ANNUAL_INSTRUCTIONAL_HOURS_TARGET,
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
  const safeHoursTarget = Math.max(1, targetHours);
  const remainingDays = Math.max(0, safeTarget - presentDays);
  const progressPercent = Math.min(
    100,
    Math.round((presentDays / safeTarget) * 100),
  );
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;
  const remainingHours = Math.max(
    0,
    Math.round((safeHoursTarget - totalHours) * 10) / 10,
  );
  const hoursProgressPercent = Math.min(
    100,
    Math.round((totalHours / safeHoursTarget) * 100),
  );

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
    targetHours: safeHoursTarget,
    remainingHours,
    hoursProgressPercent,
  };
}

export type HeatmapDayCell = {
  iso: string;
  dayNumber: number;
  isWeekend: boolean;
  isFuture: boolean;
  isToday: boolean;
  status: AttendanceStatus | null;
  totalMinutes: number;
  presentCount: number;
  intensity: "none" | "present" | "full" | "sick_excused" | "holiday" | "absent";
};

export type HeatmapMonthGrid = {
  year: number;
  monthIndex: number;
  label: string;
  leadingBlanks: number;
  presentDays: number;
  totalHours: number;
  days: HeatmapDayCell[];
};

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function buildAttendanceHeatmapMonths(
  records: ReadonlyArray<{
    recordDate: string;
    status: AttendanceStatus;
    instructionalMinutes: number;
  }>,
  todayISO: string,
  monthCount: number = 3,
): HeatmapMonthGrid[] {
  const [anchorYear, anchorMonth] = todayISO.split("-").map(Number);
  if (!anchorYear || !anchorMonth) return [];

  const byDate = new Map<
    string,
    {
      statuses: AttendanceStatus[];
      totalMinutes: number;
      presentCount: number;
    }
  >();

  for (const r of records) {
    const existing = byDate.get(r.recordDate) ?? {
      statuses: [],
      totalMinutes: 0,
      presentCount: 0,
    };
    existing.statuses.push(r.status);
    if (r.status === "present") {
      existing.presentCount += 1;
      existing.totalMinutes += Math.max(0, r.instructionalMinutes);
    }
    byDate.set(r.recordDate, existing);
  }

  const safeCount = Math.max(1, Math.min(12, monthCount));
  const months: HeatmapMonthGrid[] = [];

  for (let offset = safeCount - 1; offset >= 0; offset--) {
    const dt = new Date(Date.UTC(anchorYear, anchorMonth - 1 - offset, 1, 12));
    const year = dt.getUTCFullYear();
    const monthIndex = dt.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12)).getUTCDate();
    const firstDow = dt.getUTCDay(); // 0 Sun .. 6 Sat
    const leadingBlanks = firstDow === 0 ? 6 : firstDow - 1; // Monday-first

    let monthPresentDays = 0;
    let monthTotalMinutes = 0;
    const days: HeatmapDayCell[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const mm = String(monthIndex + 1).padStart(2, "0");
      const dd = String(day).padStart(2, "0");
      const iso = `${year}-${mm}-${dd}`;
      const dow = new Date(Date.UTC(year, monthIndex, day, 12)).getUTCDay();
      const isWeekend = dow === 0 || dow === 6;
      const isToday = iso === todayISO;
      const isFuture = iso > todayISO;
      const agg = byDate.get(iso);

      let status: AttendanceStatus | null = null;
      let intensity: HeatmapDayCell["intensity"] = "none";

      if (agg) {
        if (agg.presentCount > 0) {
          status = "present";
          const avgMinutes = agg.totalMinutes / agg.presentCount;
          intensity = avgMinutes >= 270 ? "full" : "present";
          monthPresentDays += 1;
          monthTotalMinutes += agg.totalMinutes;
        } else if (
          agg.statuses.includes("sick") ||
          agg.statuses.includes("excused")
        ) {
          status = agg.statuses.includes("sick") ? "sick" : "excused";
          intensity = "sick_excused";
        } else if (agg.statuses.includes("holiday")) {
          status = "holiday";
          intensity = "holiday";
        } else if (agg.statuses.includes("absent")) {
          status = "absent";
          intensity = "absent";
        }
      }

      days.push({
        iso,
        dayNumber: day,
        isWeekend,
        isFuture,
        isToday,
        status,
        totalMinutes: agg?.totalMinutes ?? 0,
        presentCount: agg?.presentCount ?? 0,
        intensity,
      });
    }

    months.push({
      year,
      monthIndex,
      label: `${MONTH_NAMES[monthIndex]} ${year}`,
      leadingBlanks,
      presentDays: monthPresentDays,
      totalHours: Math.round((monthTotalMinutes / 60) * 10) / 10,
      days,
    });
  }

  return months;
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
