import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { DashboardAllAssignmentsWidget } from "@/components/dashboard-all-assignments-widget";
import {
  DashboardStatStrip,
  type DashboardStatCard,
} from "@/components/dashboard/dashboard-stat-strip";
import { NeedsAttentionWidget } from "@/components/dashboard/needs-attention-widget";
import { ReadingListWidget } from "@/components/dashboard/reading-list-widget";
import { RecentNotesWidget } from "@/components/dashboard/recent-notes-widget";
import { StudentSnapshotsWidget } from "@/components/dashboard/student-snapshots-widget";
import { UpcomingEventsWidget } from "@/components/dashboard/upcoming-events-widget";
import { requireParent } from "@/auth/session";
import {
  computeAverageGrade,
  computeCompletionPercent,
  emptyUpcomingLessonsMessage,
} from "@/domain/dashboard";
import { appendStudentParam, parseStudentFilter } from "@/domain/student-filter";
import { listAlertsForParent } from "@/server/alerts";
import { listTakingsForParent } from "@/server/assignments";
import {
  listCourseProgressOverview,
  listReadingListForParent,
  listRecentNotesForDashboard,
  listStudentSnapshotsForParent,
  listUpcomingEventsForParent,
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
  const [
    ready,
    completed,
    future,
    late,
    courses,
    upcoming,
    snapshots,
    alerts,
    upcomingEvents,
    readingList,
    recentNotes,
  ] = await Promise.all([
    listTakingsForParent(session.userId, "ready_for_review", studentId),
    listTakingsForParent(session.userId, "completed", studentId),
    listTakingsForParent(session.userId, "future", studentId),
    listTakingsForParent(session.userId, "late", studentId),
    listCourseProgressOverview(session.userId, studentId),
    listUpcomingLessonsForParent(session.userId, studentId),
    listStudentSnapshotsForParent(session.userId, studentId),
    listAlertsForParent(session.userId),
    listUpcomingEventsForParent(session.userId, studentId),
    listReadingListForParent(session.userId, studentId),
    listRecentNotesForDashboard(session.userId, 4),
  ]);

  const filteredAlerts = studentId
    ? alerts.filter((alert) => alert.studentId === studentId)
    : alerts;
  const activityItems = [...ready, ...completed].slice(0, 6);
  const count = ready.length;
  const summary =
    count === 0
      ? "No items ready for review"
      : `${count} ready for review`;
  const assignmentsHref = appendStudentParam("/assignments", studentId);
  const coursesHref = appendStudentParam("/courses", studentId);
  const calendarHref = appendStudentParam("/calendar", studentId);
  const gradebookHref = appendStudentParam("/gradebook", studentId);

  const avgGrade = computeAverageGrade(courses.map((c) => c.gradePercent));
  const lateLessonTotal = snapshots.reduce(
    (sum, s) => sum + s.lateLessonCount,
    0,
  );
  const totalLateCount = late.length + lateLessonTotal;

  const statCards: DashboardStatCard[] = [
    {
      label: "Ready to Grade",
      value: String(count),
      detail: count === 0 ? "All caught up" : "Awaiting review",
      href: assignmentsHref,
      tone: count > 0 ? "accent" : "success",
    },
    {
      label: "Late Items",
      value: String(totalLateCount),
      detail:
        totalLateCount === 0
          ? "On schedule"
          : `${late.length} assignments · ${lateLessonTotal} lessons`,
      href: assignmentsHref,
      tone: totalLateCount > 0 ? "warning" : "success",
    },
    {
      label: "Active Courses",
      value: String(courses.length),
      detail: `${snapshots.length} ${snapshots.length === 1 ? "student" : "students"}`,
      href: coursesHref,
    },
    {
      label: "Average Grade",
      value: avgGrade.label,
      detail:
        avgGrade.percent != null
          ? "Across graded courses"
          : "No graded courses yet",
      href: gradebookHref,
      tone: avgGrade.percent != null && avgGrade.percent >= 80 ? "success" : "default",
    },
  ];

  return (
    <AppShell active="dashboard">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm">
          <Link
            href={assignmentsHref}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {summary}
          </Link>
        </p>
      </div>

      <DashboardStatStrip cards={statCards} />

      <div className="mt-6">
        <StudentSnapshotsWidget
          snapshots={snapshots}
          activeStudentId={studentId}
        />
      </div>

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
              href={coursesHref}
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              All Courses
            </Link>
          </div>
          {courses.length === 0 ? (
            <p className="mt-3 text-sm text-black/60 dark:text-white/60">
              No active courses.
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

        <NeedsAttentionWidget
          alerts={filteredAlerts}
          lateAssignmentCount={late.length}
          assignmentsHref={assignmentsHref}
        />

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
              href={calendarHref}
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

        <UpcomingEventsWidget
          events={upcomingEvents}
          calendarHref={calendarHref}
        />

        <section
          aria-labelledby="recent-activity-heading"
          className="rounded-lg border border-black/10 p-4 dark:border-white/15"
        >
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

        <ReadingListWidget books={readingList} />
      </div>

      <div className="mt-6">
        <RecentNotesWidget notes={recentNotes} notesHref="/notes" />
      </div>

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
          href={coursesHref}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Courses
        </Link>
        <Link
          href={calendarHref}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Calendar
        </Link>
        <Link
          href={gradebookHref}
          className="text-blue-600 hover:underline dark:text-blue-400"
        >
          Gradebook
        </Link>
      </nav>
    </AppShell>
  );
}
