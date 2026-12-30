import Link from "next/link";
import { requireStudent } from "@/auth/session";
import { AlertsMenu } from "@/components/alerts-menu";
import { CommandSearch } from "@/components/command-search";
import { LogoutButton } from "@/components/logout-button";
import { MobileNavMenu } from "@/components/mobile-nav-menu";
import {
  NavMoreMenu,
  type NavMenuLinkItem,
} from "@/components/nav-more-menu";
import { shellAppearanceClasses } from "@/domain/settings";
import { getSessionUser } from "@/server/profile";
import { getUserSettings } from "@/server/settings";
import { listAlertsForStudent } from "@/server/student-alerts";

type NavKey =
  | "dashboard"
  | "today"
  | "assignments"
  | "courses"
  | "library"
  | "gradebook"
  | "calendar"
  | "notes"
  | "logs"
  | "support"
  | "profile"
  | "alerts";

const PRIMARY_NAV: { key: NavKey; href: string; label: string }[] = [
  { key: "dashboard", href: "/student/dashboard", label: "Dashboard" },
  { key: "today", href: "/student/today", label: "Today" },
  { key: "assignments", href: "/student/assignments", label: "Assignments" },
  { key: "courses", href: "/student/courses", label: "Courses" },
  { key: "calendar", href: "/student/calendar", label: "Calendar" },
  { key: "gradebook", href: "/student/gradebook", label: "Gradebook" },
];

const MORE_NAV: NavMenuLinkItem[] = [
  {
    key: "library",
    href: "/etextbooks",
    label: "Library",
    description: "Assigned eTextbooks and bookmarks",
  },
  {
    key: "notes",
    href: "/student/notes",
    label: "Notes",
    description: "Tagged study notes and export",
  },
  {
    key: "logs",
    href: "/logs",
    label: "Logs",
    description: "Reading log, field trips, and hours",
  },
  {
    key: "support",
    href: "/support",
    label: "Support",
    description: "FAQs and walkthrough guides",
  },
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

type StudentShellProps = {
  active: NavKey;
  testMode?: boolean;
  children: React.ReactNode;
};

export async function StudentShell({
  active,
  testMode = false,
  children,
}: StudentShellProps) {
  const session = await requireStudent();
  const [user, settings, alerts] = await Promise.all([
    getSessionUser(session.userId),
    getUserSettings(session.userId),
    testMode ? Promise.resolve([]) : listAlertsForStudent(session.userId),
  ]);
  const appearance = shellAppearanceClasses(settings);

  const mobilePrimaryItems: NavMenuLinkItem[] = PRIMARY_NAV.map((item) => ({
    key: item.key,
    href: item.href,
    label: item.label,
  }));

  return (
    <div
      data-theme={appearance.dataTheme}
      data-theme-scheme={appearance.dataThemeScheme}
      data-font-size={appearance.dataFontSize}
      className={`min-h-screen bg-background text-foreground ${appearance.className}`.trim()}
    >
      <header className="sticky top-0 z-30">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 border-b border-border bg-surface/85 backdrop-blur-md"
        />
        <div className="mx-auto flex h-[53px] max-w-7xl items-center gap-3 px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-2">
            <MobileNavMenu
              primaryItems={mobilePrimaryItems}
              secondaryItems={MORE_NAV}
              activeKey={active}
              disabled={testMode}
            />
            {testMode ? (
              <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[14px] font-semibold tracking-tight text-foreground opacity-75">
                <BrandMark />
                <span className="hidden sm:inline">Homeschool Town</span>
              </div>
            ) : (
              <Link
                href="/student/dashboard"
                className="flex shrink-0 items-center gap-2 whitespace-nowrap text-[14px] font-semibold tracking-tight text-foreground transition-opacity hover:opacity-85"
              >
                <BrandMark />
                <span className="hidden sm:inline">Homeschool Town</span>
              </Link>
            )}
          </div>

          <nav
            className="hidden items-center gap-0.5 lg:flex"
            aria-label="Student navigation"
          >
            {PRIMARY_NAV.map((item) => {
              const isActive = item.key === active;
              if (testMode) {
                return (
                  <span
                    key={item.key}
                    aria-disabled="true"
                    title="Disabled during test mode"
                    className={
                      isActive
                        ? "cursor-not-allowed rounded-lg bg-accent-soft px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap opacity-50"
                        : "cursor-not-allowed rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted opacity-50"
                    }
                  >
                    {item.label}
                  </span>
                );
              }
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={
                    isActive
                      ? "rounded-lg bg-accent-soft px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-accent transition-colors"
                      : "rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
            <NavMoreMenu
              items={MORE_NAV}
              activeKey={active}
              disabled={testMode}
            />
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <CommandSearch userRole="student" disabled={testMode} />
            {!testMode ? (
              <AlertsMenu alerts={alerts} alertsHref="/student/alerts" />
            ) : null}
            {user ? (
              <p className="inline-flex items-center gap-1.5 text-[13px] text-muted">
                {testMode ? (
                  <span
                    aria-disabled="true"
                    className="inline-flex cursor-not-allowed items-center gap-1.5 font-medium text-muted/60"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-muted text-[11px] font-semibold"
                    >
                      {getInitials(user.name)}
                    </span>
                    <span className="hidden xl:inline">{user.name}</span>
                  </span>
                ) : (
                  <Link
                    href="/profile"
                    title={user.name}
                    aria-label={user.name}
                    className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent"
                    >
                      {getInitials(user.name)}
                    </span>
                    <span className="hidden xl:inline">{user.name}</span>
                  </Link>
                )}
                <span className="hidden rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted md:inline">
                  Student
                </span>
              </p>
            ) : null}
            <div className="hidden sm:block">
              <LogoutButton />
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6">{children}</main>
    </div>
  );
}
