import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { HighSchoolPlannerWorkspace } from "@/components/high-school-planner-workspace";
import { PlannerSubnav } from "@/components/planner-subnav";
import { parseStudentFilter } from "@/domain/student-filter";
import { getHighSchoolPlannerWorkspaceData } from "@/server/high-school-planner";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function HighSchoolPlannerPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );

  const data = await getHighSchoolPlannerWorkspaceData(
    session.userId,
    studentId,
  );

  return (
    <AppShell active="planner">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            High School Planner
          </h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            Plan 4-year graduation credits, customize subject requirements from Alabama’s standard, manage your course pool, and track milestones per student.
          </p>
        </div>
      </div>

      <PlannerSubnav
        active="plan"
        studentId={data.selectedStudentId}
        householdName={data.householdName}
      />

      <div className="mt-5">
        <HighSchoolPlannerWorkspace
          key={data.selectedStudentId ?? "no-student"}
          householdName={data.householdName}
          students={data.students}
          selectedStudentId={data.selectedStudentId}
          initialPool={data.pool}
          initialPlan={data.plan}
          availableCourses={data.availableCourses}
          volunteerHours={data.volunteerHours}
          verifiedVolunteerHours={data.verifiedVolunteerHours}
          totalActivityHours={data.totalActivityHours}
          honorsCount={data.honorsCount}
        />
      </div>
    </AppShell>
  );
}
