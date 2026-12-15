import Link from "next/link";
import { Suspense } from "react";
import { requireParent } from "@/auth/session";
import { AlertsMenu } from "@/components/alerts-menu";
import { LogoutButton } from "@/components/logout-button";
import { StudentFilterSelect } from "@/components/student-filter-select";
import { countReadyForReviewFromAlerts } from "@/domain/alerts";
import { shellAppearanceClasses } from "@/domain/settings";
import { listAlertsForParent } from "@/server/alerts";
import {
  getSessionUser,
  listHouseholdStudents,
} from "@/server/profile";
import { getUserSettings } from "@/server/settings";

type NavKey =
  | "dashboard"
  | "assignments"
  | "courses"
  | "planner"
  | "library"
  | "gradebook"
  | "calendar"
  | "reports"
  | "notes"
  | "support"
  | "profile"
  | "alerts";

const NAV: { key: NavKey; href: string; label: string }[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard" },
  { key: "assignments", href: "/assignments", label: "Assignments" },
  { key: "courses", href: "/courses", label: "Courses" },
  { key: "planner", href: "/planner", label: "Planner" },
  { key: "library", href: "/etextbooks", label: "Library" },
  { key: "gradebook", href: "/gradebook", label: "Gradebook" },
  { key: "calendar", href: "/calendar", label: "Calendar" },
  { key: "reports", href: "/reports", label: "Reports" },
  { key: "notes", href: "/notes", label: "Notes" },
  { key: "support", href: "/support", label: "Support" },
];

type AppShellProps = {
  active: NavKey;
  children: React.ReactNode;
};

export async function AppShell({ active, children }: AppShellProps) {
  const session = await requireParent();
  const [user, students, alerts, settings] = await Promise.all([
    getSessionUser(session.userId),
    listHouseholdStudents(session.userId),
    listAlertsForParent(session.userId),
    getUserSettings(session.userId),
  ]);
  const readyForReviewCount = countReadyForReviewFromAlerts(alerts);
  const appearance = shellAppearanceClasses(settings);

  return (
    <div
      data-theme={appearance.dataTheme}
      data-theme-scheme={appearance.dataThemeScheme}
      data-font-size={appearance.dataFontSize}
      className={`min-h-screen bg-background text-foreground ${appearance.className}`.trim()}
    >
      <header className="border-b border-black/10 dark:border-white/10">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-6 py-4">
          <span className="text-lg font-semibold tracking-tight">
            Homeschool Town
          </span>
          <nav className="flex gap-1">
            {NAV.map((item) => {
              const isActive = item.key === active;
              const badge =
                item.key === "assignments" && readyForReviewCount > 0
                  ? readyForReviewCount
                  : null;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={
                    isActive
                      ? "inline-flex items-center rounded-md bg-black/5 px-3 py-1.5 text-sm font-medium dark:bg-white/10"
                      : "inline-flex items-center rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 hover:text-foreground dark:text-white/60 dark:hover:bg-white/10"
                  }
                >
                  {item.label}
                  {badge != null ? (
                    <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-semibold text-white">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <Suspense
              fallback={
                <span className="text-sm text-black/40 dark:text-white/40">
                  Students…
                </span>
              }
            >
              <StudentFilterSelect students={students} />
            </Suspense>
            <AlertsMenu alerts={alerts} />
            {user ? (
              <p className="text-sm text-black/70 dark:text-white/70">
                <Link
                  href="/profile"
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {user.name}
                </Link>
                <span className="text-black/50 dark:text-white/50">
                  {" "}
                  · Parent
                </span>
              </p>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-8">{children}</div>
    </div>
  );
}
