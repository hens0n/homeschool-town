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
  | "records"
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
  { key: "records", href: "/records", label: "Records" },
  { key: "support", href: "/support", label: "Support" },
];

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground shadow-sm"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3.5 w-3.5"
      >
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
        <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
      </svg>
    </span>
  );
}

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
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-2 gap-y-2 px-4 py-2.5 xl:flex-nowrap">
          <Link
            href="/dashboard"
            className="flex shrink-0 items-center gap-2 whitespace-nowrap pr-0.5 text-[14px] font-semibold tracking-tight text-foreground transition-opacity hover:opacity-85"
          >
            <BrandMark />
            <span>Homeschool Town</span>
          </Link>
          <nav
            aria-label="Primary navigation"
            className="flex flex-wrap items-center gap-0.5 xl:flex-nowrap"
          >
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
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "inline-flex items-center rounded-lg bg-accent-soft px-1.5 py-1 text-[12px] font-medium whitespace-nowrap text-accent transition-colors"
                      : "inline-flex items-center rounded-lg px-1.5 py-1 text-[12px] font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                  }
                >
                  {item.label}
                  {badge != null ? (
                    <span className="ml-1 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold tabular-nums text-accent-foreground">
                      {badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Suspense
              fallback={
                <span className="text-xs text-muted">Students…</span>
              }
            >
              <StudentFilterSelect students={students} />
            </Suspense>
            <AlertsMenu alerts={alerts} />
            {user ? (
              <Link
                href="/profile"
                title={user.name}
                aria-label={user.name}
                className="inline-flex items-center gap-1.5 rounded-lg px-1 py-1 text-[12px] font-medium whitespace-nowrap text-foreground transition-colors hover:bg-surface-muted"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[10.5px] font-semibold text-accent"
                >
                  {getInitials(user.name)}
                </span>
                <span className="hidden max-w-[96px] truncate 2xl:inline">
                  {user.name}
                </span>
              </Link>
            ) : null}
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">{children}</main>
    </div>
  );
}
