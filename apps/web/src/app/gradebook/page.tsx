import { AppShell } from "@/components/app-shell";
import { GradebookCourseCards } from "@/components/gradebook-course-cards";
import { requireParent } from "@/auth/session";
import { gradebookOverviewHeading } from "@/domain/gradebook";
import { parseStudentFilter } from "@/domain/student-filter";
import { listGradebookCourses } from "@/server/gradebook";
import { listHouseholdStudents, resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function GradebookPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const rows = await listGradebookCourses(session.userId, studentId);
  const studentName =
    studentId == null
      ? null
      : ((await listHouseholdStudents(session.userId)).find(
          (s) => s.id === studentId,
        )?.name ?? null);

  return (
    <AppShell active="gradebook">
      <h1 className="text-2xl font-semibold tracking-tight">
        {gradebookOverviewHeading(studentName)}
      </h1>
      <div className="mt-6">
        <GradebookCourseCards rows={rows} />
      </div>
    </AppShell>
  );
}
