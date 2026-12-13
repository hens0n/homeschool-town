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
          <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
          <EditPersonalInfoButton
            initialName={user.name}
            initialEmail={user.email}
          />
        </div>
        <dl className="mt-6 space-y-3 text-sm">
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Name
            </dt>
            <dd className="mt-1">{user.name}</dd>
          </div>
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Email
            </dt>
            <dd className="mt-1">{user.email}</dd>
          </div>
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Role
            </dt>
            <dd className="mt-1">Student</dd>
          </div>
        </dl>
        <ResetPasswordSection />
        <ProfileCustomizationsSection
          initialSettings={settings}
          isParent={false}
        />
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
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/wizard"
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Setup Wizard
          </Link>
          <EditPersonalInfoButton
            initialName={user.name}
            initialEmail={user.email}
          />
        </div>
      </div>
      <dl className="mt-6 space-y-3 text-sm">
        <div>
          <dt className="font-medium text-black/50 dark:text-white/50">Name</dt>
          <dd className="mt-1">{user.name}</dd>
        </div>
        <div>
          <dt className="font-medium text-black/50 dark:text-white/50">
            Email
          </dt>
          <dd className="mt-1">{user.email}</dd>
        </div>
        <div>
          <dt className="font-medium text-black/50 dark:text-white/50">Role</dt>
          <dd className="mt-1">Parent</dd>
        </div>
      </dl>
      <ResetPasswordSection />
      <ProfileCustomizationsSection initialSettings={settings} isParent={true} />
      <SyncEntitlementsButton
        initialSyncedAt={household?.entitlementsSyncedAt ?? null}
      />
      <SchoolYearsSection schoolYears={schoolYears} />
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">My Students</h2>
        <div className="flex flex-wrap items-center gap-2">
          <GenerateTranscriptButton students={students} />
          <AddStudentButton />
        </div>
      </div>
      {students.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No students in this household.
        </p>
      ) : (
        <ReorderableStudentsList students={students} />
      )}
    </AppShell>
  );
}
