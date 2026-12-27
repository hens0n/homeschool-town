import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { GradeSettingsButton } from "@/components/grade-settings-button";
import { GradebookTakingSearch } from "@/components/gradebook-taking-search";
import { ReportPeriodsButton } from "@/components/report-periods-button";
import { requireParent } from "@/auth/session";
import { takingMatchesGradebookTab } from "@/domain/assignments";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  effectiveTakingDate,
  formatCurrentGrade,
  formatGradeDisplayLabel,
  formatGradeWeightsSummary,
  gradebookOverviewHeading,
  takingInReportPeriod,
} from "@/domain/gradebook";
import type { GradebookTab } from "@/domain/types";
import { isUuid } from "@/domain/uuid";
import {
  getCourseGradeSettings,
  getGradebookCourse,
  listGradebookTakings,
} from "@/server/gradebook";
import { listReportPeriodsForCourse } from "@/server/report-periods";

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
  searchParams: Promise<{ tab?: string; period?: string }>;
};

export default async function GradebookDetailPage({
  params,
  searchParams,
}: Props) {
  const session = await requireParent();
  const { courseId } = await params;
  if (!isUuid(courseId)) notFound();
  const { tab: tabParam, period: periodParam } = await searchParams;
  const course = await getGradebookCourse(session.userId, courseId);
  if (!course) notFound();

  const [allRows, settings, periods] = await Promise.all([
    listGradebookTakings(session.userId, courseId),
    getCourseGradeSettings(session.userId, courseId),
    listReportPeriodsForCourse(session.userId, courseId),
  ]);
  const gradeSettings = settings ?? { ...DEFAULT_COURSE_GRADE_SETTINGS };
  const activePeriod =
    periods.find((p) => p.id === periodParam) ?? null;
  const periodRows = allRows.filter((row) =>
    takingInReportPeriod(
      effectiveTakingDate(row.completedDate, row.dueDate),
      activePeriod,
    ),
  );
  const tabCounts: Record<GradebookTab, number> = {
    graded: periodRows.filter((row) =>
      takingMatchesGradebookTab(
        { status: row.status, graded: row.graded },
        "graded",
      ),
    ).length,
    ungraded: periodRows.filter((row) =>
      takingMatchesGradebookTab(
        { status: row.status, graded: row.graded },
        "ungraded",
      ),
    ).length,
    skipped: periodRows.filter((row) =>
      takingMatchesGradebookTab(
        { status: row.status, graded: row.graded },
        "skipped",
      ),
    ).length,
  };
  const explicitTab =
    typeof tabParam === "string"
      ? tabParam
      : Array.isArray(tabParam)
        ? tabParam[0]
        : undefined;
  const tab: GradebookTab = explicitTab
    ? parseTab(explicitTab)
    : tabCounts.graded === 0 && tabCounts.ungraded > 0
      ? "ungraded"
      : "graded";
  const rows = periodRows.filter((row) =>
    takingMatchesGradebookTab({ status: row.status, graded: row.graded }, tab),
  );

  const displayedGradePercent =
    gradeSettings.gradeDisplay === "report_period" && activePeriod
      ? computeCurrentGrade(
          allRows
            .filter(
              (row) =>
                row.graded &&
                row.pointsEarned != null &&
                row.pointsPossible != null &&
                takingInReportPeriod(
                  effectiveTakingDate(row.completedDate, row.dueDate),
                  activePeriod,
                ),
            )
            .map((row) => ({
              earned: row.pointsEarned!,
              possible: row.pointsPossible!,
              category: row.category,
            })),
          {
            useGradeWeights: gradeSettings.useGradeWeights,
            weightCategories: gradeSettings.weightCategories,
          },
        )
      : course.currentGradePercent;

  const base = `/gradebook/${courseId}`;

  return (
    <AppShell active="gradebook">
      <p className="text-sm">
        <Link
          href="/gradebook"
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Back to Gradebook
        </Link>
      </p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {gradebookOverviewHeading(course.studentName)}
      </h1>
      <h2 className="mt-1 text-lg font-medium">{course.title}</h2>
      <p className="mt-1 text-sm text-black/60 dark:text-white/60">
        Course Grade:{" "}
        {formatCurrentGrade(displayedGradePercent, gradeSettings.gradeScale)}
      </p>
      <p className="mt-1 text-xs text-black/60 dark:text-white/60">
        {formatGradeWeightsSummary(gradeSettings)} · {gradeSettings.credits}{" "}
        {gradeSettings.credits === 1 ? "credit" : "credits"} ·{" "}
        {gradeSettings.gradeScale} scale ·{" "}
        {formatGradeDisplayLabel(gradeSettings.gradeDisplay)}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
        <a
          href={`/gradebook/${courseId}/export`}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Export
        </a>
        <GradeSettingsButton
          courseId={courseId}
          initialSettings={gradeSettings}
        />
      </div>
      <ReportPeriodsButton
        courseId={courseId}
        periods={periods}
        activePeriodId={activePeriod?.id ?? null}
        activeTab={tab}
      />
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
              href={
                item.key === "graded" ? base : `${base}?tab=${item.key}`
              }
              role="tab"
              aria-selected={isActive}
              className={
                isActive
                  ? "-mb-px border-b-2 border-foreground px-4 py-2 text-sm font-medium"
                  : "px-4 py-2 text-sm text-black/60 hover:text-foreground dark:text-white/60"
              }
            >
              {item.label} ({tabCounts[item.key]})
            </Link>
          );
        })}
      </div>
      <GradebookTakingSearch
        key={tab}
        rows={rows}
        courseId={courseId}
        gradeScale={gradeSettings.gradeScale}
        weightCategories={gradeSettings.weightCategories}
      />
    </AppShell>
  );
}
