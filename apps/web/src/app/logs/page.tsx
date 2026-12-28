import { requireSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { LogsWorkspace } from "@/components/logs-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { StudentShell } from "@/components/student-shell";
import { formatISODate } from "@/domain/calendar";
import { parseStudentFilter } from "@/domain/student-filter";
import { getLogsWorkspaceData } from "@/server/logs";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function LogsPage({ searchParams }: Props) {
  const session = await requireSession();
  const params = await searchParams;
  const studentId =
    session.role === "parent"
      ? await resolveStudentFilter(
          session.userId,
          parseStudentFilter(params.student),
        )
      : session.userId;
  const data = await getLogsWorkspaceData(session.userId, studentId);

  const body = (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Reading, Field Trips &amp; Activities
      </h1>
      <p className="mt-0.5 text-sm text-muted">
        Log outside books, educational trips, extracurriculars, and volunteer
        hours. Volunteer hours feed directly into the High School Planner.
      </p>
      {session.role === "parent" ? (
        <RecordsSubnav active="logs" studentId={studentId} />
      ) : null}
      <div className="mt-6">
        <LogsWorkspace
          role={data.role}
          todayISO={formatISODate(new Date())}
          students={data.students}
          selectedStudentId={studentId}
          reading={data.reading}
          readingSummary={data.readingSummary}
          trips={data.trips}
          activities={data.activities}
          activitySummary={data.activitySummary}
        />
      </div>
    </>
  );

  if (session.role === "student") {
    return <StudentShell active="logs">{body}</StudentShell>;
  }
  return <AppShell active="records">{body}</AppShell>;
}
