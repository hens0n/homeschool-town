import { redirect } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { SetupWizard } from "@/components/setup-wizard";
import {
  getHouseholdSummary,
  getSessionUser,
  listHouseholdStudents,
} from "@/server/profile";
import { getUserSettings } from "@/server/settings";

export default async function WizardPage() {
  const session = await requireParent();
  const user = await getSessionUser(session.userId);
  if (!user) redirect("/auth");

  const [household, students, settings] = await Promise.all([
    getHouseholdSummary(user.householdId),
    listHouseholdStudents(user.id),
    getUserSettings(user.id),
  ]);

  return (
    <AppShell active="profile">
      <h1 className="text-2xl font-semibold tracking-tight">
        Household Setup Wizard
      </h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        Configure your household name, school year, and default preferences.
      </p>
      <SetupWizard
        initialHouseholdName={household?.name ?? ""}
        initialSchoolYear={household?.schoolYearLabel ?? "2026–2027"}
        initialCompletedAt={household?.wizardCompletedAt ?? null}
        students={students}
        initialSettings={settings}
      />
    </AppShell>
  );
}
