import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PlannerSubnav } from "@/components/planner-subnav";
import { StandardizedTestsWorkspace } from "@/components/standardized-tests-workspace";
import { parseStudentFilter } from "@/domain/student-filter";
import { resolveStudentFilter } from "@/server/profile";
import { getStandardizedTestsHubData } from "@/server/standardized-tests";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function StandardizedTestsPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );

  const data = await getStandardizedTestsHubData(session.userId, studentId);

  return (
    <AppShell active="planner">
      <PlannerSubnav
        active="tests"
        studentId={data.selectedStudent?.id ?? null}
        householdName={data.householdName}
      />
      <div className="mt-5">
        <StandardizedTestsWorkspace
          students={data.students.map((s) => ({ id: s.id, name: s.name }))}
          selectedStudentId={data.selectedStudent?.id ?? null}
          selectedStudentName={data.selectedStudent?.name ?? null}
          tests={data.tests}
          externalCourses={data.externalCourses}
          reviewers={data.reviewers}
          summary={data.summary}
          externalCreditsSummary={data.externalCreditsSummary}
          milestoneLinked={data.testMilestones.some((m) => m.completed)}
        />
      </div>
    </AppShell>
  );
}
