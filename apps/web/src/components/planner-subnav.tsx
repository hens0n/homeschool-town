import Link from "next/link";
import { plannerTranscriptHref } from "@/domain/transcript";

export type PlannerTabKey = "plan" | "tests" | "transcript";

export function PlannerSubnav({
  active,
  studentId,
  householdName,
}: {
  active: PlannerTabKey;
  studentId?: string | null;
  householdName?: string | null;
}) {
  const query = studentId ? `?student=${encodeURIComponent(studentId)}` : "";
  const transcriptHref = studentId
    ? (plannerTranscriptHref({
        studentId,
        schoolName: householdName?.trim() || "Homeschool Academy",
      }) ?? "/profile/transcript")
    : "/profile/transcript";

  const tabs: { key: PlannerTabKey; href: string; label: string }[] = [
    { key: "plan", href: `/planner${query}`, label: "4-Year Course Plan" },
    {
      key: "tests",
      href: `/planner/tests${query}`,
      label: "Standardized Tests & Co-op",
    },
    {
      key: "transcript",
      href: transcriptHref,
      label: "Official Transcript",
    },
  ];

  return (
    <nav
      aria-label="Planner sections"
      className="mt-4 flex flex-wrap gap-1 border-b border-border pb-2 text-sm print:hidden"
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.href}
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
