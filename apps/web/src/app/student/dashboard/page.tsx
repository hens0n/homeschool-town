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
  listReadingListForStudent,
  listRecentNotesForDashboard,
  listUpcomingEventsForStudent,
  loadStudentDashboardOverview,
} from "@/server/dashboard";
import { getUserSettings } from "@/server/settings";
import { listAvailableAssessmentsForStudent } from "@/server/student-assignments";

export default async function StudentDashboardPage() {
  const session = await requireStudent();
  const [
    available,
    overview,
    upcomingEvents,
    readingList,
    recentNotes,
    studentSettings,
  ] = await Promise.all([
    listAvailableAssessmentsForStudent(session.userId),
    loadStudentDashboardOverview(session.userId),
    listUpcomingEventsForStudent(session.userId),
    listReadingListForStudent(session.userId),
    listRecentNotesForDashboard(session.userId, 4),
    getUserSettings(session.userId),
  ]);
  const { courses, upcoming, completed, future, late } = overview;
  const allowSeeGrades = studentSettings.allowSeeGrades;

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
      value: allowSeeGrades ? avgGrade.label : "Hidden",
      detail: allowSeeGrades
        ? avgGrade.percent != null
          ? `${courses.length} ${courses.length === 1 ? "course" : "courses"}`
          : "No grades yet"
        : "Hidden by parent",
      href: "/student/gradebook",
      tone:
        allowSeeGrades && avgGrade.percent != null && avgGrade.percent >= 80
          ? "success"
          : "default",
    },
  ];

  return (
    <StudentShell active="dashboard">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Your courses, assessments, and upcoming schedule
          </p>
        </div>
        <Link
          href="/student/assignments"
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            count > 0
              ? "bg-accent-soft text-accent hover:opacity-90"
              : "bg-success-soft text-success hover:opacity-90"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${
              count > 0 ? "bg-accent" : "bg-success"
            }`}
          />
          {summary}
        </Link>
      </div>

      <DashboardStatStrip cards={statCards} />

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <section
          aria-labelledby="course-progress-heading"
          className="ui-card p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="course-progress-heading"
              className="text-base font-semibold tracking-tight"
            >
              Course Progress Overview
            </h2>
            <Link
              href="/student/courses"
              className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              All Courses
            </Link>
          </div>
          {courses.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
              No enrolled courses yet.
            </p>
          ) : (
            <ul className="mt-4 space-y-3 text-sm">
              {courses.map((course) => {
                const pct = computeCompletionPercent(
                  course.completedLessons,
                  course.totalLessons,
                );
                return (
                  <li
                    key={course.id}
                    className="space-y-2 rounded-lg border border-border bg-surface-muted/40 p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={course.href}
                        className="font-semibold text-foreground hover:text-accent hover:underline"
                      >
                        {course.title}
                        <span className="ml-2 text-xs font-normal text-muted">
                          {course.weekLabel ? course.weekLabel : ""}
                          {allowSeeGrades
                            ? `${course.weekLabel ? " · " : ""}${course.gradeLabel}`
                            : ""}
                        </span>
                      </Link>
                      {course.totalLessons > 0 ? (
                        <span className="text-xs font-medium tabular-nums text-muted">
                          {pct}%
                        </span>
                      ) : null}
                    </div>
                    {course.totalLessons > 0 ? (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-border">
                        <div
                          className="h-full rounded-full bg-accent"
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
          className="ui-card p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="upcoming-heading"
              className="text-base font-semibold tracking-tight"
            >
              Upcoming
            </h2>
            <Link
              href="/student/calendar"
              className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              Schedule
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
              {emptyUpcomingLessonsMessage()}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border text-sm">
              {upcoming.slice(0, 6).map((lesson) => (
                <li key={lesson.id} className="py-2 first:pt-0 last:pb-0">
                  <Link
                    href={lesson.href}
                    className="font-medium text-accent hover:underline"
                  >
                    {lesson.courseTitle}: {lesson.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {allowSeeGrades ? (
          <StudentRecentGradesWidget completed={completed} />
        ) : null}

        <UpcomingEventsWidget
          events={upcomingEvents}
          calendarHref="/student/calendar"
        />

        <ReadingListWidget books={readingList} />
      </div>

      <div className="mt-5">
        <RecentNotesWidget notes={recentNotes} notesHref="/student/notes" />
      </div>

      <StudentAllAssignmentsWidget
        completed={completed}
        future={future}
        late={late}
      />

      <nav
        aria-label="Shortcuts"
        className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-5 text-xs"
      >
        <span className="mr-1 font-medium uppercase tracking-wider text-muted">
          Quick Links
        </span>
        <Link
          href="/student/assignments"
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Assignments
        </Link>
        <Link
          href="/student/courses"
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Courses
        </Link>
        <Link
          href="/student/calendar"
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Calendar
        </Link>
        <Link
          href="/student/gradebook"
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Gradebook
        </Link>
      </nav>
    </StudentShell>
  );
}
