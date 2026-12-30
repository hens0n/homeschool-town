import Link from "next/link";

export type RecordsTabKey =
  | "overview"
  | "attendance"
  | "logs"
  | "portfolio"
  | "packet"
  | "routine"
  | "budget";

const TABS: { key: RecordsTabKey; href: string; label: string }[] = [
  { key: "overview", href: "/records", label: "Overview" },
  { key: "attendance", href: "/attendance", label: "Attendance" },
  { key: "logs", href: "/logs", label: "Logs & Hours" },
  { key: "portfolio", href: "/portfolio", label: "Portfolio" },
  { key: "packet", href: "/records/packet", label: "Compliance Packet" },
  { key: "routine", href: "/routine", label: "Routine" },
  { key: "budget", href: "/budget", label: "Budget" },
];

export function RecordsSubnav({
  active,
  studentId,
}: {
  active: RecordsTabKey;
  studentId?: string | null;
}) {
  return (
    <nav
      aria-label="Records sections"
      className="mt-4 flex flex-wrap gap-1 border-b border-border pb-2 text-sm print:hidden"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        const href =
          studentId && tab.key !== "budget"
            ? `${tab.href}?student=${studentId}`
            : tab.href;
        return (
          <Link
            key={tab.key}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={
              isActive
                ? "rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent"
                : "rounded-lg px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
