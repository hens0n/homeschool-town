import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PortfolioWorkspace } from "@/components/portfolio-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { formatISODate } from "@/domain/calendar";
import { parseStudentFilter } from "@/domain/student-filter";
import { getPortfolioWorkspaceData } from "@/server/portfolio";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function PortfolioPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const data = await getPortfolioWorkspaceData(session.userId, { studentId });

  return (
    <AppShell active="records">
      <h1 className="text-2xl font-semibold tracking-tight">
        Portfolio &amp; Work Samples
      </h1>
      <RecordsSubnav active="portfolio" studentId={studentId} />
      <div className="mt-6">
        <PortfolioWorkspace
          todayISO={formatISODate(new Date())}
          students={data.students}
          schoolYears={data.schoolYears}
          courses={data.courses}
          selectedStudentId={studentId}
          samples={data.samples}
          gradedAssessments={data.gradedAssessments}
          reading={data.reading}
          trips={data.trips}
          activities={data.activities}
        />
      </div>
    </AppShell>
  );
}
