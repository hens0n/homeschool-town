import { and, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  attendanceRecords,
  households,
  lessonVideoProgress,
  lessons,
  readingLogs,
  studySessions,
} from "@/db/schema";
import {
  DEFAULT_ANNUAL_INSTRUCTIONAL_HOURS_TARGET,
  DEFAULT_ANNUAL_SCHOOL_DAYS_TARGET,
  isAttendanceStatus,
  summarizeAttendance,
  type AttendanceRecordSummaryInput,
  type AttendanceStatus,
  type AttendanceSummary,
} from "@/domain/attendance";
import { formatISODate } from "@/domain/calendar";
import { householdIdForParent } from "@/server/auth-context";
import { listHouseholdStudents } from "@/server/profile";

export type AttendanceRecordDto = {
  id: string;
  studentUserId: string;
  studentName: string;
  recordDate: string;
  status: AttendanceStatus;
  instructionalMinutes: number;
  notes: string | null;
};

export type AttendanceWorkspaceData = {
  records: AttendanceRecordDto[];
  summary: AttendanceSummary;
  suggestedMinutesByStudent: Record<string, number>;
  loggedTodayByStudent: Record<
    string,
    { status: AttendanceStatus; instructionalMinutes: number }
  >;
};

export async function getAttendanceWorkspaceData(
  parentUserId: string,
  options: {
    studentId?: string | null;
    from?: string;
    to?: string;
    targetDays?: number;
    targetHours?: number;
  } = {},
): Promise<AttendanceWorkspaceData> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) {
    return {
      records: [],
      summary: summarizeAttendance([], options.targetDays, options.targetHours),
      suggestedMinutesByStudent: {},
      loggedTodayByStudent: {},
    };
  }

  const [householdRows, students] = await Promise.all([
    db
      .select({
        attendanceTargetDays: households.attendanceTargetDays,
        attendanceTargetHours: households.attendanceTargetHours,
      })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1),
    listHouseholdStudents(parentUserId),
  ]);

  const effectiveTargetDays =
    options.targetDays ??
    householdRows[0]?.attendanceTargetDays ??
    DEFAULT_ANNUAL_SCHOOL_DAYS_TARGET;
  const effectiveTargetHours =
    options.targetHours ??
    householdRows[0]?.attendanceTargetHours ??
    DEFAULT_ANNUAL_INSTRUCTIONAL_HOURS_TARGET;

  const studentNameById = new Map(students.map((s) => [s.id, s.name]));
  const studentIds = options.studentId
    ? [options.studentId]
    : students.map((s) => s.id);

  const conditions = [eq(attendanceRecords.householdId, householdId)];
  if (options.studentId) {
    conditions.push(eq(attendanceRecords.studentUserId, options.studentId));
  }
  if (options.from) {
    conditions.push(gte(attendanceRecords.recordDate, options.from));
  }
  if (options.to) {
    conditions.push(lte(attendanceRecords.recordDate, options.to));
  }

  const todayISO = formatISODate(new Date());
  const [rows, completedTakings, videoRows, todayStudyRows, todayReadingRows] =
    await Promise.all([
      db
        .select()
        .from(attendanceRecords)
        .where(and(...conditions))
        .orderBy(desc(attendanceRecords.recordDate)),
      studentIds.length > 0
        ? db
            .select({
              studentUserId: assignmentTakings.studentUserId,
              expectedDurationSeconds: assignments.expectedDurationSeconds,
              videoDurationSeconds: lessons.videoDurationSeconds,
            })
            .from(assignmentTakings)
            .innerJoin(
              assignments,
              eq(assignmentTakings.assignmentId, assignments.id),
            )
            .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
            .where(
              and(
                inArray(assignmentTakings.studentUserId, studentIds),
                eq(assignmentTakings.completedDate, todayISO),
              ),
            )
        : Promise.resolve([]),
      studentIds.length > 0
        ? db
            .select({
              studentUserId: lessonVideoProgress.studentUserId,
              watchSeconds: lessonVideoProgress.watchSeconds,
              updatedAt: lessonVideoProgress.updatedAt,
            })
            .from(lessonVideoProgress)
            .where(inArray(lessonVideoProgress.studentUserId, studentIds))
        : Promise.resolve([]),
      studentIds.length > 0
        ? db
            .select({
              studentUserId: studySessions.studentUserId,
              durationMinutes: studySessions.durationMinutes,
            })
            .from(studySessions)
            .where(
              and(
                inArray(studySessions.studentUserId, studentIds),
                eq(studySessions.sessionDate, todayISO),
              ),
            )
        : Promise.resolve([]),
      studentIds.length > 0
        ? db
            .select({
              studentUserId: readingLogs.studentUserId,
              minutesRead: readingLogs.minutesRead,
            })
            .from(readingLogs)
            .where(
              and(
                inArray(readingLogs.studentUserId, studentIds),
                eq(readingLogs.dateFinished, todayISO),
              ),
            )
        : Promise.resolve([]),
    ]);

  const records: AttendanceRecordDto[] = rows.map((row) => ({
    id: row.id,
    studentUserId: row.studentUserId,
    studentName: studentNameById.get(row.studentUserId) ?? "Student",
    recordDate: row.recordDate,
    status: isAttendanceStatus(row.status) ? row.status : "present",
    instructionalMinutes: row.instructionalMinutes,
    notes: row.notes,
  }));

  const loggedTodayByStudent: Record<
    string,
    { status: AttendanceStatus; instructionalMinutes: number }
  > = {};
  for (const r of records) {
    if (r.recordDate === todayISO) {
      loggedTodayByStudent[r.studentUserId] = {
        status: r.status,
        instructionalMinutes: r.instructionalMinutes,
      };
    }
  }

  const suggestedSeconds = new Map<string, number>();
  for (const t of completedTakings) {
    const secs = t.expectedDurationSeconds ?? 1800; // default 30m per completed item
    suggestedSeconds.set(
      t.studentUserId,
      (suggestedSeconds.get(t.studentUserId) ?? 0) + secs,
    );
  }
  for (const v of videoRows) {
    if (formatISODate(v.updatedAt) === todayISO) {
      suggestedSeconds.set(
        v.studentUserId,
        (suggestedSeconds.get(v.studentUserId) ?? 0) + v.watchSeconds,
      );
    }
  }
  for (const s of todayStudyRows) {
    suggestedSeconds.set(
      s.studentUserId,
      (suggestedSeconds.get(s.studentUserId) ?? 0) + s.durationMinutes * 60,
    );
  }
  for (const r of todayReadingRows) {
    suggestedSeconds.set(
      r.studentUserId,
      (suggestedSeconds.get(r.studentUserId) ?? 0) + r.minutesRead * 60,
    );
  }

  const suggestedMinutesByStudent: Record<string, number> = {};
  for (const [sid, secs] of suggestedSeconds.entries()) {
    suggestedMinutesByStudent[sid] = Math.round(secs / 60);
  }

  return {
    records,
    summary: summarizeAttendance(
      records,
      effectiveTargetDays,
      effectiveTargetHours,
    ),
    suggestedMinutesByStudent,
    loggedTodayByStudent,
  };
}

export async function listAttendanceCsvRows(
  parentUserId: string,
  options: { studentId?: string | null; from?: string; to?: string } = {},
): Promise<AttendanceRecordSummaryInput[]> {
  const data = await getAttendanceWorkspaceData(parentUserId, options);
  return data.records.map((r) => ({
    recordDate: r.recordDate,
    studentName: r.studentName,
    status: r.status,
    instructionalMinutes: r.instructionalMinutes,
    notes: r.notes,
  }));
}
