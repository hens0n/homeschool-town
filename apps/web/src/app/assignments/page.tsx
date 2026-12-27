import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { ParentAssignmentsWorkspace } from "@/components/parent-assignments-workspace";
import { requireParent } from "@/auth/session";
import {
  appendStudentParam,
  parseStudentFilter,
} from "@/domain/student-filter";
import type { AssignmentsTab } from "@/domain/types";
import { listTakingsForParent } from "@/server/assignments";
import { resolveStudentFilter } from "@/server/profile";

const TABS: { key: AssignmentsTab; label: string }[] = [
  { key: "ready_for_review", label: "Ready for Review" },
  { key: "skipped", label: "Skipped" },
  { key: "completed", label: "Completed" },
  { key: "future", label: "Future" },
  { key: "late", label: "Late" },
];

function parseTab(value: string | string[] | undefined): AssignmentsTab {
  const raw = Array.isArray(value) ? value[0] : value;
  if (
    raw === "skipped" ||
    raw === "completed" ||
    raw === "future" ||
    raw === "late"
  ) {
    return raw;
  }
  return "ready_for_review";
}

type AssignmentsPageProps = {
  searchParams: Promise<{ tab?: string; student?: string }>;
};

export default async function AssignmentsPage({
  searchParams,
}: AssignmentsPageProps) {
  const session = await requireParent();
  const params = await searchParams;
  const tab = parseTab(params.tab);
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const rows = await listTakingsForParent(session.userId, tab, studentId);

  return (
    <AppShell active="assignments">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Assignments
        </h1>
        <p className="mt-0.5 text-sm text-muted">
          Review submissions, adjust scores, and manage upcoming or overdue work
        </p>
      </div>
      <div
        role="tablist"
        aria-label="Assignment tabs"
        className="mt-5 inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-border bg-surface-muted/80 p-1"
      >
        {TABS.map((item) => {
          const isActive = item.key === tab;
          const href =
            item.key === "ready_for_review"
              ? appendStudentParam("/assignments", studentId)
              : appendStudentParam(`/assignments?tab=${item.key}`, studentId);
          return (
            <Link
              key={item.key}
              href={href}
              role="tab"
              aria-selected={isActive}
              className={
                isActive
                  ? "rounded-lg bg-surface px-3.5 py-1.5 text-sm font-medium text-foreground shadow-xs"
                  : "rounded-lg px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground"
              }
            >
              {item.label}
            </Link>
          );
        })}
      </div>
      <ParentAssignmentsWorkspace
        rows={rows}
        showChrome={tab === "ready_for_review"}
      />
    </AppShell>
  );
}
