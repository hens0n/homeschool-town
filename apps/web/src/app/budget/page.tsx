import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { BudgetWorkspace } from "@/components/budget-workspace";
import { RecordsSubnav } from "@/components/records-subnav";
import { formatISODate } from "@/domain/calendar";
import { getBudgetWorkspaceData } from "@/server/budget";

export default async function BudgetPage() {
  const session = await requireParent();
  const data = await getBudgetWorkspaceData(session.userId);

  return (
    <AppShell active="records">
      <h1 className="text-2xl font-semibold tracking-tight">
        Curriculum Cost &amp; Budget
      </h1>
      <p className="mt-0.5 text-sm text-muted">
        Track curriculum purchases, co-op fees, subscriptions, and upcoming
        renewal reminders.
      </p>
      <RecordsSubnav active="budget" />
      <div className="mt-6">
        <BudgetWorkspace
          todayISO={formatISODate(new Date())}
          courses={data.courses}
          schoolYears={data.schoolYears}
          items={data.items}
          summary={data.summary}
          upcomingRenewals={data.upcomingRenewals}
        />
      </div>
    </AppShell>
  );
}
