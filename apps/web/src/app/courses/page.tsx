import { AppShell } from "@/components/app-shell";
import { AssignCourseButton } from "@/components/assign-course-button";
import { CoursesTable } from "@/components/courses-table";
import { requireParent } from "@/auth/session";
import { parseStudentFilter } from "@/domain/student-filter";
import { listCoursesForParent } from "@/server/courses";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function CoursesPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const rows = await listCoursesForParent(session.userId, studentId);

  return (
    <AppShell active="courses">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        <AssignCourseButton />
      </div>
      <div className="mt-6">
        <CoursesTable rows={rows} />
      </div>
    </AppShell>
  );
}
