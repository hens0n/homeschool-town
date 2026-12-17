import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import {
  DashboardStatStrip,
  type DashboardStatCard,
} from "@/components/dashboard/dashboard-stat-strip";
import { ReadingListWidget } from "@/components/dashboard/reading-list-widget";
import { RecentNotesWidget } from "@/components/dashboard/recent-notes-widget";
import { StudentAllAssignmentsWidget } from "@/components/dashboard/student-all-assignments-widget";
import { StudentReadyAssessmentsWidget } from "@/components/dashboard/student-ready-assessments-widget";
import { StudentRecentGradesWidget } from "@/components/dashboard/student-recent-grades-widget";
import { UpcomingEventsWidget } from "@/components/dashboard/upcoming-events-widget";
import { requireStudent } from "@/auth/session";
import {
  computeAverageGrade,
  computeCompletionPercent,
  emptyUpcomingLessonsMessage,
} from "@/domain/dashboard";
import {
  listCourseProgressOverviewForStudent,
  listReadingListForStudent,
  listRecentNotesForDashboard,
  listUpcomingEventsForStudent,
  listUpcomingLessonsForStudent,
} from "@/server/dashboard";
import {
  listAllAssignmentsForStudent,
  listAvailableAssessmentsForStudent,
} from "@/server/student-assignments";

export default async function StudentDashboardPage() {
  const session = await requireStudent();
  const [
    available,
    courses,
    upcoming,
    completed,
    future,
    late,
    upcomingEvents,
    readingList,
    recentNotes,
  ] = await Promise.all([
    listAvailableAssessmentsForStudent(session.userId),
    listCourseProgressOverviewForStudent(session.userId),
    listUpcomingLessonsForStudent(session.userId),
    listAllAssignmentsForStudent(session.userId, "completed"),
    listAllAssignmentsForStudent(session.userId, "future"),
    listAllAssignmentsForStudent(session.userId, "late"),
    listUpcomingEventsForStudent(session.userId),
    listReadingListForStudent(session.userId),
    listRecentNotesForDashboard(session.userId, 4),
  ]);

  const count = available.length;
  const summary =
    count === 0
      ? "No available assessments"
      : `${count} available assessment${count === 1 ? "" : "s"}`;

  const avgGrade = computeAverageGrade(courses.map((c) => c.gradePercent));
  const completedLessons = courses.reduce(
    (sum, c) => sum + c.completedLessons,
    0,
  );
  const totalLessons = courses.reduce((sum, c) => sum + c.totalLessons, 0);
  const lessonPct = computeCompletionPercent(completedLessons, totalLessons);

  const statCards: DashboardStatCard[] = [
    {
      label: "To Take",
      value: String(count),
      detail: count === 0 ? "All caught up" : "Ready to start",
      href: "/student/assignments",
      tone: count > 0 ? "accent" : "success",
    },
    {
      label: "Late Work",
      value: String(late.length),
      detail: late.length === 0 ? "On track" : "Needs attention",
      href: "/student/assignments",
      tone: late.length > 0 ? "warning" : "success",
    },
    {
      label: "Lesson Progress",
      value: `${lessonPct}%`,
      detail: `${completedLessons} of ${totalLessons} lessons`,
      href: "/student/courses",
    },
    {
      label: "Overall Grade",
      value: avgGrade.label,
      detail:
        avgGrade.percent != null
          ? `${courses.length} ${courses.length === 1 ? "course" : "courses"}`
          : "No grades yet",
      href: "/student/gradebook",
      tone: avgGrade.percent != null && avgGrade.percent >= 80 ? "success" : "default",
    },
  ];

  return (
    <StudentShell active="dashboard">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm">
          <Link
            href="/student/assignments"
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {summary}
          </Link>
        </p>
      </div>

      <DashboardStatStrip cards={statCards} />

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="course-progress-heading"
          className="rounded-lg border border-black/10 p-4 dark:border-white/15"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="course-progress-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Course Progress Overview
            </h2>
            <Link
              href="/student/courses"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              All Courses
            </Link>
          </div>
          {courses.length === 0 ? (
            <p className="mt-3 text-sm text-black/60 dark:text-white/60">
              No enrolled courses yet.
            </p>
          ) : (
            <ul className="mt-3 space-y-3 text-sm">
              {courses.map((course) => {
                const pct = computeCompletionPercent(
                  course.completedLessons,
                  course.totalLessons,
                );
                return (
                  <li key={course.id} className="space-y-1">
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
                    {course.totalLessons > 0 ? (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15">
                        <div
                          className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <StudentReadyAssessmentsWidget available={available} />

        <section
          aria-labelledby="upcoming-heading"
          className="rounded-lg border border-black/10 p-4 dark:border-white/15"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="upcoming-heading"
              className="text-lg font-semibold tracking-tight"
            >
              Upcoming
            </h2>
            <Link
              href="/student/calendar"
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Schedule
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="mt-3 text-sm text-black/60 dark:text-white/60">
              {emptyUpcomingLessonsMessage()}
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {upcoming.slice(0, 6).map((lesson) => (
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

        <StudentRecentGradesWidget completed={completed} />

        <UpcomingEventsWidget
          events={upcomingEvents}
          calendarHref="/student/calendar"
        />

        <ReadingListWidget books={readingList} />
      </div>

      <div className="mt-6">
        <RecentNotesWidget notes={recentNotes} notesHref="/student/notes" />
      </div>

      <StudentAllAssignmentsWidget
        completed={completed}
        future={future}
        late={late}
      />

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
