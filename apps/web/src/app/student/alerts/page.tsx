import { requireStudent } from "@/auth/session";
import { AlertsList } from "@/components/alerts-list";
import { StudentShell } from "@/components/student-shell";
import { emptyAlertsMessage } from "@/domain/alerts";
import { listAlertsForStudent } from "@/server/student-alerts";

export default async function StudentAlertsPage() {
  const session = await requireStudent();
  const alerts = await listAlertsForStudent(session.userId);

  return (
    <StudentShell active="alerts">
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
    </StudentShell>
  );
}
