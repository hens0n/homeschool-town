import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { DashboardAllAssignmentsWidget } from "@/components/dashboard-all-assignments-widget";
import {
  DashboardStatStrip,
  type DashboardStatCard,
} from "@/components/dashboard/dashboard-stat-strip";
import { GradeTrendWidget } from "@/components/dashboard/grade-trend-widget";
import { HelpRequestsWidget } from "@/components/dashboard/help-requests-widget";
import { NeedsAttentionWidget } from "@/components/dashboard/needs-attention-widget";
import { ReadingListWidget } from "@/components/dashboard/reading-list-widget";
import { RecentNotesWidget } from "@/components/dashboard/recent-notes-widget";
import { StudentSnapshotsWidget } from "@/components/dashboard/student-snapshots-widget";
import { UpcomingEventsWidget } from "@/components/dashboard/upcoming-events-widget";
import { WeeklyHoursChart } from "@/components/dashboard/weekly-hours-chart";
import { requireParent } from "@/auth/session";
import { countRenewalsFromAlerts } from "@/domain/alerts";
import { formatISODate } from "@/domain/calendar";
import {
  computeAverageGrade,
  computeCompletionPercent,
  emptyUpcomingLessonsMessage,
} from "@/domain/dashboard";
import {
  buildContextualDailySummary,
  formatHoursLabel,
} from "@/domain/dashboard-analytics";
import { appendStudentParam, parseStudentFilter } from "@/domain/student-filter";
import { listAlertsForParent } from "@/server/alerts";
import { listOpenHelpRequestsForParent } from "@/server/help-requests";
import {
  listReadingListForParent,
  listRecentNotesForDashboard,
  listUpcomingEventsForParent,
  loadParentDashboardOverview,
} from "@/server/dashboard";
import { loadParentDashboardAnalytics } from "@/server/dashboard-analytics";
import { resolveStudentFilter } from "@/server/profile";

type Props = { searchParams: Promise<{ student?: string }> };

export default async function DashboardPage({ searchParams }: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const todayISO = formatISODate(new Date());
  const [
    overview,
    analytics,
    alerts,
    upcomingEvents,
    readingList,
    recentNotes,
    openHelpRequests,
  ] = await Promise.all([
    loadParentDashboardOverview(session.userId, studentId, todayISO),
    loadParentDashboardAnalytics(session.userId, studentId, todayISO),
    listAlertsForParent(session.userId, todayISO),
    listUpcomingEventsForParent(session.userId, studentId, todayISO),
    listReadingListForParent(session.userId, studentId),
    listRecentNotesForDashboard(session.userId, 4),
    listOpenHelpRequestsForParent(session.userId, studentId),
  ]);
  const { ready, completed, future, late, courses, upcoming, snapshots } =
    overview;

  const filteredAlerts = studentId
    ? alerts.filter(
        (alert) => alert.studentId == null || alert.studentId === studentId,
      )
    : alerts;
  const renewalCount = countRenewalsFromAlerts(filteredAlerts);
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
  const attendanceHref = appendStudentParam("/attendance", studentId);
  const logsHref = appendStudentParam("/logs", studentId);
  const gradeNextHref = ready[0]?.action?.href ?? assignmentsHref;

  const avgGrade = computeAverageGrade(courses.map((c) => c.gradePercent));
  const lateLessonTotal = snapshots.reduce(
    (sum, s) => sum + s.lateLessonCount,
    0,
  );
  const totalLateCount = late.length + lateLessonTotal;

  const hoursDelta = analytics.weeklyHours.deltaPercent;
  const hoursDetail =
    hoursDelta != null && analytics.weeklyHours.thisWeekHours > 0
      ? `${hoursDelta >= 0 ? "+" : ""}${hoursDelta}% vs prior avg`
      : `Target ${analytics.weeklyHours.targetHours}h / week`;

  const statCards: DashboardStatCard[] = [
    {
      label: "Ready to Grade",
      value: String(count),
      detail: count === 0 ? "All caught up" : "Awaiting review",
      href: gradeNextHref,
      tone: count > 0 ? "accent" : "success",
    },
    {
      label: "Upcoming Renewals",
      value: String(renewalCount),
      detail:
        renewalCount === 0
          ? "None in next 60 days"
          : "Budget & course licenses",
      href: "/budget",
      tone: renewalCount > 0 ? "warning" : "success",
    },
    {
      label: "Hours Logged (Wk)",
      value: formatHoursLabel(analytics.weeklyHours.thisWeekHours),
      detail: hoursDetail,
      href: logsHref,
      tone:
        analytics.weeklyHours.thisWeekHours >= analytics.weeklyHours.targetHours
          ? "success"
          : "default",
    },
    {
      label: "Needs Attention",
      value: String(totalLateCount),
      detail:
        totalLateCount === 0
          ? avgGrade.percent != null
            ? `On track · ${avgGrade.label} avg`
            : "On schedule"
          : `${late.length} ${late.length === 1 ? "assignment" : "assignments"} · ${lateLessonTotal} ${lateLessonTotal === 1 ? "lesson" : "lessons"}`,
      href: assignmentsHref,
      tone: totalLateCount > 0 ? "danger" : "success",
    },
  ];

  const dailySummary = buildContextualDailySummary({
    todayISO,
    readyToGradeCount: count,
    renewalCount,
    thisWeekHours: analytics.weeklyHours.thisWeekHours,
    lateCount: totalLateCount,
  });

  return (
    <AppShell active="dashboard">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Dashboard
            </h1>
            <Link
              href={assignmentsHref}
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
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
          <p className="mt-1 text-sm text-muted">{dailySummary}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={attendanceHref} className="ui-btn-secondary text-xs">
            Log Attendance
          </Link>
          <Link href={assignmentsHref} className="ui-btn-secondary text-xs">
            + Add Assignment
          </Link>
          <Link href={gradeNextHref} className="ui-btn-primary text-xs">
            {count > 0 ? `Grade Next (${count})` : "Open Assignments"}
          </Link>
        </div>
      </div>

      <DashboardStatStrip cards={statCards} />

      <HelpRequestsWidget requests={openHelpRequests} />

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.55fr_1fr]">
        <WeeklyHoursChart summary={analytics.weeklyHours} logsHref={logsHref} />
        <GradeTrendWidget
          trend={analytics.gradeTrend}
          snapshots={snapshots}
          gradebookHref={gradebookHref}
        />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <NeedsAttentionWidget
          alerts={filteredAlerts}
          lateAssignmentCount={late.length}
          assignmentsHref={assignmentsHref}
        />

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
              href={coursesHref}
              className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
            >
              All Courses
            </Link>
          </div>
          {courses.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
              No active courses.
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
                        href={appendStudentParam(course.href, studentId)}
                        className="font-semibold text-foreground hover:text-accent hover:underline"
                      >
                        {course.title}
                        <span className="ml-2 text-xs font-normal text-muted">
                          {course.studentName}
                          {course.weekLabel ? ` · ${course.weekLabel}` : ""}
                          {` · ${course.gradeLabel}`}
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
      </div>

      <div className="mt-5">
        <StudentSnapshotsWidget
          snapshots={snapshots}
          activeStudentId={studentId}
        />
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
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
              href={calendarHref}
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

        <UpcomingEventsWidget
          events={upcomingEvents}
          calendarHref={calendarHref}
        />

        <section
          aria-labelledby="recent-activity-heading"
          className="ui-card p-5"
        >
          <h2
            id="recent-activity-heading"
            className="text-base font-semibold tracking-tight"
          >
            Recent Activity
          </h2>
          {activityItems.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
              No recent activity.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border text-sm">
              {activityItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <span className="text-foreground">
                    <strong className="font-semibold">{item.studentName}</strong>
                    <span className="text-muted">
                      {" "}
                      · {item.title} ({item.courseTitle})
                    </span>
                  </span>
                  {item.action ? (
                    <Link
                      href={item.action.href}
                      className="shrink-0 rounded-md bg-surface-muted px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
                    >
                      {item.action.label === "Grade"
                        ? "View Grade"
                        : item.action.label}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <ReadingListWidget books={readingList} />
      </div>

      <div className="mt-5">
        <RecentNotesWidget notes={recentNotes} notesHref="/notes" />
      </div>

      <DashboardAllAssignmentsWidget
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
          href={assignmentsHref}
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Assignments
        </Link>
        <Link
          href={coursesHref}
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Courses
        </Link>
        <Link
          href={calendarHref}
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Calendar
        </Link>
        <Link
          href={gradebookHref}
          className="rounded-md bg-surface px-2.5 py-1 font-medium text-muted ring-1 ring-border transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          Gradebook
        </Link>
      </nav>
    </AppShell>
  );
}
