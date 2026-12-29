import { requireSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { LogsWorkspace, type LogsTabKey } from "@/components/logs-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { StudentShell } from "@/components/student-shell";
import { formatISODate } from "@/domain/calendar";
import { parseStudentFilter } from "@/domain/student-filter";
import { getLogsWorkspaceData } from "@/server/logs";
import { resolveStudentFilter } from "@/server/profile";

function parseLogsTab(raw: string | undefined): LogsTabKey {
  if (raw === "trips" || raw === "activities" || raw === "honors") return raw;
  return "reading";
}

type Props = { searchParams: Promise<{ student?: string; tab?: string }> };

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
  const initialTab = parseLogsTab(params.tab);
  const data = await getLogsWorkspaceData(session.userId, studentId);

  const body = (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Reading, Field Trips, Activities &amp; Honors
      </h1>
      <p className="mt-0.5 text-sm text-muted">
        Log outside books, educational trips, extracurricular leadership,
        verified community service hours, and awards for the official high
        school transcript.
      </p>
      {session.role === "parent" ? (
        <RecordsSubnav active="logs" studentId={studentId} />
      ) : null}
      <div className="mt-6">
        <LogsWorkspace
          role={data.role}
          householdName={data.householdName}
          todayISO={formatISODate(new Date())}
          initialTab={initialTab}
          students={data.students}
          selectedStudentId={studentId}
          reading={data.reading}
          readingSummary={data.readingSummary}
          trips={data.trips}
          activities={data.activities}
          honors={data.honors}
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
