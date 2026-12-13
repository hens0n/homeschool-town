import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { DashboardAllAssignmentsWidget } from "@/components/dashboard-all-assignments-widget";
import { requireParent } from "@/auth/session";
import { emptyUpcomingLessonsMessage } from "@/domain/dashboard";
import { parseStudentFilter, appendStudentParam } from "@/domain/student-filter";
import { listTakingsForParent } from "@/server/assignments";
import {
  listCourseProgressOverview,
  listUpcomingLessonsForParent,
} from "@/server/dashboard";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const [ready, completed, future, late, courses, upcoming] = await Promise.all([
    listTakingsForParent(session.userId, "ready_for_review", studentId),
    listTakingsForParent(session.userId, "completed", studentId),
    listTakingsForParent(session.userId, "future", studentId),
    listTakingsForParent(session.userId, "late", studentId),
    listCourseProgressOverview(session.userId, studentId),
    listUpcomingLessonsForParent(session.userId, studentId),
  ]);
  const activityItems = [...ready, ...completed].slice(0, 6);
  const count = ready.length;
  const summary =
    count === 0
      ? "No items ready for review"
      : `${count} ready for review`;
  const assignmentsHref = appendStudentParam("/assignments", studentId);

  return (
    <AppShell active="dashboard">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-sm">
        <Link
          href={assignmentsHref}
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
                href={appendStudentParam(course.href, studentId)}
                className="font-medium text-blue-600 hover:underline dark:text-blue-400"
              >
                {course.title}
                <span className="ml-2 font-normal text-black/70 dark:text-white/70">
                  {course.studentName}
                  {course.weekLabel ? ` · ${course.weekLabel}` : ""}
                  {` · ${course.gradeLabel}`}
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
      <section aria-labelledby="recent-activity-heading" className="mt-8">
        <h2
          id="recent-activity-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Recent Activity
        </h2>
        {activityItems.length === 0 ? (
          <p className="mt-3 text-sm text-black/60 dark:text-white/60">
            No recent activity.
          </p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {activityItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span>
                  <strong>{item.studentName}</strong> · {item.title} (
                  {item.courseTitle})
                </span>
                {item.action ? (
                  <Link
                    href={item.action.href}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {item.action.label}
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <DashboardAllAssignmentsWidget
        completed={completed}
        future={future}
        late={late}
      />
      <nav
        aria-label="Shortcuts"
        className="mt-6 flex flex-wrap gap-4 text-sm"
      >
        <Link
          href={assignmentsHref}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Assignments
        </Link>
        <Link
          href={appendStudentParam("/courses", studentId)}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Courses
        </Link>
        <Link
          href={appendStudentParam("/calendar", studentId)}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Calendar
        </Link>
        <Link
          href={appendStudentParam("/gradebook", studentId)}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Gradebook
        </Link>
      </nav>
    </AppShell>
  );
}
