import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { requireStudent } from "@/auth/session";
import { emptyUpcomingLessonsMessage } from "@/domain/dashboard";
import {
  listCourseProgressOverviewForStudent,
  listUpcomingLessonsForStudent,
} from "@/server/dashboard";
import { listAvailableAssessmentsForStudent } from "@/server/student-assignments";

export default async function StudentDashboardPage() {
  const session = await requireStudent();
  const [available, courses, upcoming] = await Promise.all([
    listAvailableAssessmentsForStudent(session.userId),
    listCourseProgressOverviewForStudent(session.userId),
    listUpcomingLessonsForStudent(session.userId),
  ]);
  const count = available.length;
  const summary =
    count === 0
      ? "No available assessments"
      : `${count} available assessment${count === 1 ? "" : "s"}`;

  return (
    <StudentShell active="dashboard">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-sm">
        <Link
          href="/student/assignments"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {summary}
        </Link>
      </p>
      <section aria-labelledby="course-progress-heading" className="mt-8">
        <h2
          id="course-progress-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Course Progress Overview
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          {courses.map((course) => (
            <li key={course.id}>
              <Link
                href={course.href}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {course.title}
                <span className="ml-2 font-normal text-black/70 dark:text-white/70">
                  {course.weekLabel ? `${course.weekLabel} · ` : ""}
                  {course.gradeLabel}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="upcoming-heading" className="mt-8">
        <h2
          id="upcoming-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Upcoming
        </h2>
        {upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-black/60 dark:text-white/60">
            {emptyUpcomingLessonsMessage()}
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {upcoming.map((lesson) => (
              <li key={lesson.id}>
                <Link
                  href={lesson.href}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {lesson.courseTitle}: {lesson.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <nav
        aria-label="Shortcuts"
        className="mt-6 flex flex-wrap gap-4 text-sm"
      >
        <Link
          href="/student/assignments"
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Assignments
        </Link>
        <Link
          href="/student/courses"
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Courses
        </Link>
        <Link
          href="/student/calendar"
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Calendar
        </Link>
        <Link
          href="/student/gradebook"
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Gradebook
        </Link>
      </nav>
    </StudentShell>
  );
}
