import Link from "next/link";
import { notFound } from "next/navigation";
import { StudentShell } from "@/components/student-shell";
import { GradebookTakingSearch } from "@/components/gradebook-taking-search";
import { ManageAssignmentsButton } from "@/components/manage-assignments-button";
import { requireStudent } from "@/auth/session";
import { takingMatchesGradebookTab } from "@/domain/assignments";
import {
  formatCourseGrade,
  studentGradebookBackLabel,
} from "@/domain/gradebook";
import type { GradebookTab } from "@/domain/types";
import { isUuid } from "@/domain/uuid";
import {
  getGradebookCourseForStudent,
  listGradebookTakingsForStudent,
} from "@/server/gradebook";
import { getUserSettings } from "@/server/settings";

const TABS: { key: GradebookTab; label: string }[] = [
  { key: "graded", label: "Graded" },
  { key: "ungraded", label: "Ungraded" },
  { key: "skipped", label: "Skipped" },
];

function parseTab(value: string | string[] | undefined): GradebookTab {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "ungraded" || raw === "skipped") return raw;
  return "graded";
}

type Props = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function StudentGradebookDetailPage({
  params,
  searchParams,
}: Props) {
  const session = await requireStudent();
  const settings = await getUserSettings(session.userId);
  if (!settings.allowSeeGrades) {
    return (
      <StudentShell active="gradebook">
        <h1 className="text-2xl font-semibold tracking-tight">Gradebook</h1>
        <p className="mt-6 rounded-lg border border-black/10 p-5 text-sm text-black/70 dark:border-white/15 dark:text-white/70">
          Grades are currently hidden by your parent.
        </p>
      </StudentShell>
    );
  }
  const { courseId } = await params;
  if (!isUuid(courseId)) notFound();
  const { tab: tabParam } = await searchParams;
  const tab = parseTab(tabParam);
  const course = await getGradebookCourseForStudent(session.userId, courseId);
  if (!course) notFound();

  const allRows = await listGradebookTakingsForStudent(
    session.userId,
    courseId,
  );
  const rows = allRows.filter((row) =>
    takingMatchesGradebookTab(
      { status: row.status, graded: row.graded },
      tab,
    ),
  );

  const base = `/student/gradebook/${courseId}`;

  return (
    <StudentShell active="gradebook">
      <p className="text-sm">
        <Link
          href="/student/gradebook"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {studentGradebookBackLabel()}
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {course.title}
      </h1>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        {formatCourseGrade(course.currentGradePercent, course.gradeScale)}
      </p>
      <ManageAssignmentsButton />
      <div
        role="tablist"
        aria-label="Gradebook tabs"
        className="mt-6 flex gap-1 border-b border-black/10 dark:border-white/10"
      >
        {TABS.map((item) => {
          const isActive = item.key === tab;
          return (
            <Link
              key={item.key}
              href={item.key === "graded" ? base : `${base}?tab=${item.key}`}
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
      <GradebookTakingSearch
        key={tab}
        rows={rows}
        readOnly
        gradeScale={course.gradeScale}
      />
    </StudentShell>
  );
}
