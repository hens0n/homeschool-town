import Link from "next/link";
import { redirect } from "next/navigation";
import { AddStudentButton } from "@/components/add-student-button";
import { AppShell } from "@/components/app-shell";
import { EditPersonalInfoButton } from "@/components/edit-personal-info-button";
import { GenerateTranscriptButton } from "@/components/generate-transcript-button";
import { ProfileCustomizationsSection } from "@/components/profile-customizations-section";
import { ReorderableStudentsList } from "@/components/reorderable-students-list";
import { ResetPasswordSection } from "@/components/reset-password-section";
import { SchoolYearsSection } from "@/components/school-years-section";
import { StudentShell } from "@/components/student-shell";
import { SyncEntitlementsButton } from "@/components/sync-entitlements-button";
import { readSession } from "@/auth/session";
import {
  getHouseholdSummary,
  getSessionUser,
  listHouseholdStudents,
} from "@/server/profile";
import { listSchoolYearsForParent } from "@/server/school-years";
import { getUserSettings } from "@/server/settings";

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default async function ProfilePage() {
  const session = await readSession();
  if (!session) redirect("/auth");

  const [user, settings] = await Promise.all([
    getSessionUser(session.userId),
    getUserSettings(session.userId),
  ]);
  if (!user) redirect("/auth");

  if (user.role === "student") {
    return (
      <StudentShell active="profile">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Profile
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              Your account details and appearance preferences
            </p>
          </div>
          <EditPersonalInfoButton
            initialName={user.name}
            initialEmail={user.email}
          />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <section className="ui-card p-5 lg:col-span-1">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-base font-semibold text-accent"
              >
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">
                  {user.name}
                </p>
                <span className="mt-0.5 inline-flex rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                  Student
                </span>
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Name
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {user.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Email
                </dt>
                <dd className="mt-0.5 text-foreground">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Role
                </dt>
                <dd className="mt-0.5 text-foreground">Student</dd>
              </div>
            </dl>
            <ResetPasswordSection />
          </section>

          <div className="lg:col-span-2">
            <ProfileCustomizationsSection
              initialSettings={settings}
              isParent={false}
            />
          </div>
        </div>
      </StudentShell>
    );
  }

  const [students, household, schoolYears] = await Promise.all([
    listHouseholdStudents(user.id),
    getHouseholdSummary(user.householdId),
    listSchoolYearsForParent(user.id),
  ]);

  return (
    <AppShell active="profile">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Profile
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Manage your household, appearance theme, school years, and students
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/wizard" className="ui-btn-secondary">
            Setup Wizard
          </Link>
          <EditPersonalInfoButton
            initialName={user.name}
            initialEmail={user.email}
          />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <section className="ui-card p-5">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-soft text-base font-semibold text-accent"
              >
                {getInitials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold text-foreground">
                  {user.name}
                </p>
                <span className="mt-0.5 inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                  Parent
                </span>
              </div>
            </div>
            <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Name
                </dt>
                <dd className="mt-0.5 font-medium text-foreground">
                  {user.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Email
                </dt>
                <dd className="mt-0.5 text-foreground">{user.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Role
                </dt>
                <dd className="mt-0.5 text-foreground">Parent</dd>
              </div>
            </dl>
            <ResetPasswordSection />
          </section>

          <SyncEntitlementsButton
            initialSyncedAt={household?.entitlementsSyncedAt ?? null}
          />

          <SchoolYearsSection schoolYears={schoolYears} />

          <section className="ui-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                My Students
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <GenerateTranscriptButton students={students} />
                <AddStudentButton />
              </div>
            </div>
            {students.length === 0 ? (
              <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
                No students in this household.
              </p>
            ) : (
              <ReorderableStudentsList students={students} />
            )}
          </section>
        </div>

        <div className="lg:col-span-7">
          <ProfileCustomizationsSection
            initialSettings={settings}
            isParent={true}
          />
        </div>
      </div>
    </AppShell>
  );
}
