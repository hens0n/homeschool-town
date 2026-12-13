import Link from "next/link";
import { StudentShell } from "@/components/student-shell";
import { AvailableAssessmentsSearch } from "@/components/available-assessments-search";
import { ManageAssignmentsButton } from "@/components/manage-assignments-button";
import { StudentAllAssignmentsTable } from "@/components/student-all-assignments-table";
import { requireStudent } from "@/auth/session";
import type { StudentAllAssignmentsTab } from "@/domain/types";
import {
  listAllAssignmentsForStudent,
  listAvailableAssessmentsForStudent,
} from "@/server/student-assignments";

const TABS: { key: StudentAllAssignmentsTab; label: string }[] = [
  { key: "completed", label: "Completed" },
  { key: "future", label: "Future" },
  { key: "late", label: "Late" },
];

function parseTab(
  value: string | string[] | undefined,
): StudentAllAssignmentsTab {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "future" || raw === "late") return raw;
  return "completed";
}

type Props = {
  searchParams: Promise<{ tab?: string }>;
};

export default async function StudentAssignmentsPage({ searchParams }: Props) {
  const session = await requireStudent();
  const { tab: tabParam } = await searchParams;
  const tab = parseTab(tabParam);
  const [availableRows, allRows] = await Promise.all([
    listAvailableAssessmentsForStudent(session.userId),
    listAllAssignmentsForStudent(session.userId, tab),
  ]);

  return (
    <StudentShell active="assignments">
      <section aria-labelledby="available-assessments-heading">
        <h1
          id="available-assessments-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          Available Assessments
        </h1>
        <AvailableAssessmentsSearch rows={availableRows} />
      </section>

      <section aria-labelledby="all-assignments-heading" className="mt-10">
        <h2
          id="all-assignments-heading"
          className="text-lg font-semibold tracking-tight"
        >
          All Assignments
        </h2>
        <ManageAssignmentsButton />
        <div
          role="tablist"
          aria-label="All Assignments tabs"
          className="mt-4 flex gap-1 border-b border-black/10 dark:border-white/10"
        >
          {TABS.map((item) => {
            const isActive = item.key === tab;
            return (
              <Link
                key={item.key}
                href={
                  item.key === "completed"
                    ? "/student/assignments"
                    : `/student/assignments?tab=${item.key}`
                }
                role="tab"
                aria-selected={isActive}
                className={
                  isActive
                    ? "-mb-px border-b-2 border-foreground px-4 py-2 text-sm font-medium"
                    : "px-4 py-2 text-sm text-black/60 hover:text-foreground dark:text-white/60"
                }
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="mt-6">
          <StudentAllAssignmentsTable rows={allRows} />
        </div>
      </section>
    </StudentShell>
  );
}
