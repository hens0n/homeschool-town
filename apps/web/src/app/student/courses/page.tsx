import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { StudentCoursesTable } from "@/components/student-courses-table";
import { requireStudent } from "@/auth/session";
import { countLateLessons } from "@/domain/alerts";
import { formatISODate } from "@/domain/calendar";
import {
  listCoursesForStudent,
  listLessonsForStudentCourse,
} from "@/server/courses";

type Props = {
  searchParams: Promise<{ filter?: string }>;
};

export default async function StudentCoursesPage({ searchParams }: Props) {
  const session = await requireStudent();
  const { filter } = await searchParams;
  const lateOnly = filter === "late";

  const courses = await listCoursesForStudent(session.userId);
  const todayISO = formatISODate(new Date());
  const rows = await Promise.all(
    courses.map(async (course) => {
      const lessons = await listLessonsForStudentCourse(
        session.userId,
        course.id,
      );
      return {
        ...course,
        lateLessonCount: countLateLessons(lessons, todayISO),
      };
    }),
  );

  const totalLate = rows.reduce((sum, r) => sum + r.lateLessonCount, 0);
  const visibleRows = lateOnly
    ? rows.filter((r) => r.lateLessonCount > 0)
    : rows;

  return (
    <StudentShell active="courses">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        {totalLate > 0 ? (
          <div className="flex items-center gap-3 text-sm">
            {lateOnly ? (
              <Link
                href="/student/courses"
                className="rounded-md border border-black/15 px-3 py-1.5 font-medium hover:bg-black/5 dark:border-white/20"
              >
                Show All Courses
              </Link>
            ) : (
              <Link
                href="/student/courses?filter=late"
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                {totalLate} late {totalLate === 1 ? "lesson" : "lessons"}
              </Link>
            )}
          </div>
        ) : null}
      </div>
      <div className="mt-6">
        <StudentCoursesTable rows={visibleRows} />
      </div>
    </StudentShell>
  );
}
