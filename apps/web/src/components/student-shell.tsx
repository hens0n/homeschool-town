import Link from "next/link";
import { requireStudent } from "@/auth/session";
import { LogoutButton } from "@/components/logout-button";
import { shellAppearanceClasses } from "@/domain/settings";
import { getSessionUser } from "@/server/profile";
import { getUserSettings } from "@/server/settings";

type NavKey =
  | "dashboard"
  | "assignments"
  | "courses"
  | "library"
  | "gradebook"
  | "calendar"
  | "notes"
  | "support"
  | "profile";

const NAV: { key: NavKey; href: string; label: string }[] = [
  { key: "dashboard", href: "/student/dashboard", label: "Dashboard" },
  { key: "assignments", href: "/student/assignments", label: "Assignments" },
  { key: "courses", href: "/student/courses", label: "Courses" },
  { key: "library", href: "/etextbooks", label: "Library" },
  { key: "gradebook", href: "/student/gradebook", label: "Gradebook" },
  { key: "calendar", href: "/student/calendar", label: "Calendar" },
  { key: "notes", href: "/student/notes", label: "Notes" },
  { key: "support", href: "/support", label: "Support" },
];

type StudentShellProps = {
  active: NavKey;
  children: React.ReactNode;
};

export async function StudentShell({ active, children }: StudentShellProps) {
  const session = await requireStudent();
  const [user, settings] = await Promise.all([
    getSessionUser(session.userId),
    getUserSettings(session.userId),
  ]);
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
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  className={
                    isActive
                      ? "rounded-md bg-black/5 px-3 py-1.5 text-sm font-medium dark:bg-white/10"
                      : "rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 hover:text-foreground dark:text-white/60 dark:hover:bg-white/10"
                  }
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex flex-wrap items-center gap-3">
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
                  · Student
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
