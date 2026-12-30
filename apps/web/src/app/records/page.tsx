import Link from "next/link";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { RecordsSubnav } from "@/components/records-subnav";
import { formatCurrencyCents } from "@/domain/records";
import { getAttendanceWorkspaceData } from "@/server/attendance";
import { getBudgetWorkspaceData } from "@/server/budget";
import { getLogsWorkspaceData } from "@/server/logs";
import { getPortfolioWorkspaceData } from "@/server/portfolio";
import { listRoutineTasksForParent } from "@/server/routine";

export default async function RecordsOverviewPage() {
  const session = await requireParent();
  const [attendance, logs, portfolio, tasks, budget] = await Promise.all([
    getAttendanceWorkspaceData(session.userId),
    getLogsWorkspaceData(session.userId),
    getPortfolioWorkspaceData(session.userId),
    listRoutineTasksForParent(session.userId),
    getBudgetWorkspaceData(session.userId),
  ]);

  const cards = [
    {
      href: "/attendance",
      title: "Attendance & Hours",
      metric: `${attendance.summary.presentDays} / ${attendance.summary.targetDays} days`,
      detail: `${attendance.summary.totalHours.toFixed(1)} instructional hrs · CSV export`,
    },
    {
      href: "/logs",
      title: "Reading, Trips & Activities",
      metric: `${logs.readingSummary.totalBooks} books · ${logs.activitySummary.volunteerHours}h service`,
      detail: `${logs.trips.length} field trips · ${logs.activitySummary.totalHours}h total activities`,
    },
    {
      href: "/portfolio",
      title: "Portfolio & Work Samples",
      metric: `${portfolio.samples.length} samples`,
      detail: `${portfolio.gradedAssessments.length} graded assessments · Printable archive`,
    },
    {
      href: "/records/packet",
      title: "Compliance Packet",
      metric: "PDF & ZIP",
      detail: "Bundle attendance, transcript, reading, service & files",
    },
    {
      href: "/routine",
      title: "Daily Routine & Chores",
      metric: `${tasks.filter((t) => t.completedToday).length} / ${tasks.length} done today`,
      detail: "Synced to each student's Today checklist",
    },
    {
      href: "/budget",
      title: "Curriculum Budget",
      metric: formatCurrencyCents(budget.summary.totalSpentCents),
      detail: `${budget.upcomingRenewals.length} renewals in next 90 days`,
    },
  ];

  return (
    <AppShell active="records">
      <h1 className="text-2xl font-semibold tracking-tight">Records Hub</h1>
      <p className="mt-0.5 text-sm text-muted">
        Attendance compliance, reading &amp; activity logs, work sample
        portfolios, daily routines, and curriculum budgeting.
      </p>
      <RecordsSubnav active="overview" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="ui-card block p-5 transition-colors hover:border-accent"
          >
            <div className="text-xs font-medium uppercase tracking-wider text-muted">
              {card.title}
            </div>
            <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
              {card.metric}
            </div>
            <p className="mt-1.5 text-xs text-muted">{card.detail}</p>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
