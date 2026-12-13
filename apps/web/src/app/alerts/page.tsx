import { requireParent } from "@/auth/session";
import { AlertsList } from "@/components/alerts-list";
import { AppShell } from "@/components/app-shell";
import { emptyAlertsMessage } from "@/domain/alerts";
import { listAlertsForParent } from "@/server/alerts";

export default async function AlertsPage() {
  const session = await requireParent();
  const alerts = await listAlertsForParent(session.userId);

  return (
    <AppShell active="alerts">
      <h1 className="text-2xl font-semibold tracking-tight">
        Alerts &amp; Updates
      </h1>
      {alerts.length === 0 ? (
        <p className="mt-4 text-sm text-black/60 dark:text-white/60">
          {emptyAlertsMessage()}
        </p>
      ) : (
        <AlertsList alerts={alerts} />
      )}
    </AppShell>
  );
}
