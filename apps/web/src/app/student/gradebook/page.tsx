import { StudentShell } from "@/components/student-shell";
import { GradebookCourseCards } from "@/components/gradebook-course-cards";
import { requireStudent } from "@/auth/session";
import { studentGradebookOverviewHeading } from "@/domain/gradebook";
import { listGradebookCoursesForStudent } from "@/server/gradebook";
import { getUserSettings } from "@/server/settings";

export default async function StudentGradebookPage() {
  const session = await requireStudent();
  const settings = await getUserSettings(session.userId);

  if (!settings.allowSeeGrades) {
    return (
      <StudentShell active="gradebook">
        <h1 className="text-2xl font-semibold tracking-tight">
          {studentGradebookOverviewHeading()}
        </h1>
        <p className="mt-6 rounded-lg border border-black/10 p-5 text-sm text-black/70 dark:border-white/15 dark:text-white/70">
          Grades are currently hidden by your parent.
        </p>
      </StudentShell>
    );
  }

  const rows = await listGradebookCoursesForStudent(session.userId);

  return (
    <StudentShell active="gradebook">
      <h1 className="text-2xl font-semibold tracking-tight">
        {studentGradebookOverviewHeading()}
      </h1>
      <div className="mt-6">
        <GradebookCourseCards
          rows={rows}
          hrefBase="/student/gradebook"
          showStudentName={false}
        />
      </div>
    </StudentShell>
  );
}
