import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { AttendanceWorkspace } from "@/components/attendance-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { formatISODate } from "@/domain/calendar";
import { parseStudentFilter } from "@/domain/student-filter";
import { getAttendanceWorkspaceData } from "@/server/attendance";
import {
  listHouseholdStudents,
  resolveStudentFilter,
} from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function AttendancePage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const [students, data] = await Promise.all([
    listHouseholdStudents(session.userId),
    getAttendanceWorkspaceData(session.userId, { studentId }),
  ]);
  const exportHref = studentId
    ? `/attendance/export?student=${studentId}`
    : "/attendance/export";

  return (
    <AppShell active="records">
      <h1 className="text-2xl font-semibold tracking-tight">
        Attendance &amp; Hours
      </h1>
      <p className="mt-0.5 text-sm text-muted">
        Track daily school days toward your annual target, instructional hours,
        and compliance CSV exports.
      </p>
      <RecordsSubnav active="attendance" studentId={studentId} />
      <div className="mt-6">
        <AttendanceWorkspace
          students={students}
          selectedStudentId={studentId}
          todayISO={formatISODate(new Date())}
          records={data.records}
          summary={data.summary}
          suggestedMinutesByStudent={data.suggestedMinutesByStudent}
          loggedTodayByStudent={data.loggedTodayByStudent}
          exportHref={exportHref}
        />
      </div>
    </AppShell>
  );
}
