import Link from "next/link";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PrintButton } from "@/components/print-button";
import { formatISODate } from "@/domain/calendar";
import { formatGradebookDate } from "@/domain/gradebook";
import {
  computeReportRange,
  parseReportMetric,
  parseReportMonth,
  parseReportRangeMode,
  parseReportTab,
  summarizeReportMetric,
  type ReportMetric,
  type ReportRangeMode,
  type ReportTab,
} from "@/domain/reports";
import {
  appendStudentParam,
  parseStudentFilter,
} from "@/domain/student-filter";
import { resolveStudentFilter } from "@/server/profile";
import { getParentDateRangeReport } from "@/server/reports";

type SearchParams = Promise<{
  month?: string;
  range?: string;
  date?: string;
  from?: string;
  to?: string;
  tab?: string;
  metric?: string;
  student?: string;
}>;

const RANGE_LINKS: { key: ReportRangeMode; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
  { key: "custom", label: "Custom" },
];

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

const METRIC_LINKS: { key: ReportMetric; label: string }[] = [
  { key: "days", label: "Days" },
  { key: "lessons", label: "Lessons" },
  { key: "hours", label: "Hours" },
];

const TAB_LINKS: { key: ReportTab; label: string }[] = [
  { key: "lessons", label: "Lessons" },
  { key: "assignments", label: "Assignments" },
  { key: "videos", label: "Videos" },
];

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireParent();
  const params = await searchParams;
  const todayISO = formatISODate(new Date());
  const rangeMode = parseReportRangeMode(params.range);
  const month = parseReportMonth(params.month, todayISO);
  const tab = parseReportTab(params.tab);
  const metric = parseReportMetric(params.metric);
  const range = computeReportRange({
    mode: rangeMode,
    month,
    date: params.date,
    from: params.from,
    to: params.to,
    todayISO,
  });
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );

  const report = await getParentDateRangeReport(
    session.userId,
    range.from,
    range.to,
    studentId,
  );
  const summary = summarizeReportMetric(metric, report.lessons, report.videos);
  const rangeLabel = range.label;

  function buildHref(overrides: {
    range?: ReportRangeMode;
    month?: string;
    date?: string;
    from?: string;
    to?: string;
    tab?: ReportTab;
    metric?: ReportMetric;
  }) {
    const r = overrides.range ?? rangeMode;
    const m = overrides.month ?? month;
    const d = overrides.date ?? range.anchorDate;
    const f = overrides.from ?? range.from;
    const to = overrides.to ?? range.to;
    const t = overrides.tab ?? tab;
    const met = overrides.metric ?? metric;
    const qs = new URLSearchParams();
    qs.set("range", r);
    if (r === "month") qs.set("month", m);
    else if (r === "week" || r === "day") qs.set("date", d);
    else {
      qs.set("from", f);
      qs.set("to", to);
    }
    qs.set("tab", t);
    qs.set("metric", met);
    return appendStudentParam(`/reports?${qs.toString()}`, studentId);
  }

  const exportParams = new URLSearchParams({
    range: rangeMode,
    month,
    date: range.anchorDate,
    from: range.from,
    to: range.to,
  });
  if (studentId) exportParams.set("student", studentId);
  const exportHref = `/reports/export?${exportParams.toString()}`;

  return (
    <AppShell active="reports">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Reports</h1>
          <p className="mt-1 text-sm text-black/60 dark:text-white/60">
            {rangeLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1" role="group" aria-label="Date range mode">
            {RANGE_LINKS.map((item) => (
              <Link
                key={item.key}
                href={buildHref({ range: item.key })}
                aria-current={rangeMode === item.key ? "true" : undefined}
                className={
                  rangeMode === item.key
                    ? "rounded-md bg-black/5 px-3 py-1.5 text-sm font-medium dark:bg-white/10"
                    : "rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                }
              >
                {item.label}
              </Link>
            ))}
          </div>
          {rangeMode !== "custom" ? (
            <>
              <Link
                href={
                  rangeMode === "month"
                    ? buildHref({ month: range.prevDate })
                    : buildHref({ date: range.prevDate })
                }
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Prev
              </Link>
              <Link
                href={
                  rangeMode === "month"
                    ? buildHref({ month: range.nextDate })
                    : buildHref({ date: range.nextDate })
                }
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Next
              </Link>
            </>
          ) : null}
          <a
            href={exportHref}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Export CSV
          </a>
          <PrintButton />
        </div>
      </div>

      {rangeMode === "custom" ? (
        <form
          method="get"
          action="/reports"
          className="mt-4 flex flex-wrap items-end gap-3 rounded-lg border border-black/10 p-3 text-sm dark:border-white/15"
        >
          <input type="hidden" name="range" value="custom" />
          <input type="hidden" name="tab" value={tab} />
          <input type="hidden" name="metric" value={metric} />
          {studentId ? (
            <input type="hidden" name="student" value={studentId} />
          ) : null}
          <div>
            <label htmlFor="report-from" className="block text-xs font-medium">
              From
            </label>
            <input
              id="report-from"
              name="from"
              type="date"
              defaultValue={range.from}
              className="mt-1 rounded-md border border-black/15 bg-transparent px-2.5 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          <div>
            <label htmlFor="report-to" className="block text-xs font-medium">
              To
            </label>
            <input
              id="report-to"
              name="to"
              type="date"
              defaultValue={range.to}
              className="mt-1 rounded-md border border-black/15 bg-transparent px-2.5 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background"
          >
            Apply Range
          </button>
        </form>
      ) : null}

      <section
        aria-label="Summary metrics"
        className="mt-6 rounded-lg border border-black/10 p-4 dark:border-white/15"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1" role="group" aria-label="Metric type">
            {METRIC_LINKS.map((item) => (
              <Link
                key={item.key}
                href={buildHref({ metric: item.key })}
                aria-current={metric === item.key ? "true" : undefined}
                className={
                  metric === item.key
                    ? "rounded-md bg-black/5 px-3 py-1.5 text-sm font-medium dark:bg-white/10"
                    : "rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
                }
              >
                {item.label}
              </Link>
            ))}
          </div>
          <p className="text-sm font-semibold">Total {summary.totalLabel}</p>
        </div>

        {summary.courses.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-3 text-xs text-black/70 dark:text-white/70">
            {summary.courses.map((course) => (
              <li
                key={course.courseId}
                className="rounded-md bg-black/5 px-2.5 py-1 dark:bg-white/10"
              >
                <span className="font-medium">{course.courseTitle}:</span>{" "}
                {course.valueLabel}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div
        role="tablist"
        aria-label="Report sections"
        className="mt-8 flex gap-2 border-b border-black/10 pb-2 text-sm dark:border-white/10"
      >
        {TAB_LINKS.map((item) => (
          <Link
            key={item.key}
            role="tab"
            aria-selected={tab === item.key}
            href={buildHref({ tab: item.key })}
            className={
              tab === item.key
                ? "rounded-md bg-black/5 px-3 py-1.5 font-medium dark:bg-white/10"
                : "rounded-md px-3 py-1.5 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            }
          >
            {item.label}
          </Link>
        ))}
      </div>

      <div id="printTarget" className="mt-6">
        {tab === "lessons" ? (
          report.lessons.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">
              No lessons in this period.
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-black/60 dark:border-white/10 dark:text-white/60">
                  <th className="py-2 pr-4 font-medium">Lesson</th>
                  <th className="py-2 pr-4 font-medium">Course</th>
                  <th className="py-2 pr-4 font-medium">Student</th>
                  <th className="py-2 pr-4 font-medium">Due Date</th>
                  <th className="py-2 font-medium">Progress</th>
                </tr>
              </thead>
              <tbody>
                {report.lessons.map((lesson) => (
                  <tr
                    key={lesson.id}
                    className="border-b border-black/5 dark:border-white/10"
                  >
                    <td className="py-2.5 pr-4">
                      <Link
                        href={`/courses/${lesson.courseId}/${lesson.id}`}
                        className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {lesson.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Link
                        href={`/courses/${lesson.courseId}`}
                        className="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {lesson.courseTitle}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">{lesson.studentName}</td>
                    <td className="py-2.5 pr-4">
                      {formatGradebookDate(lesson.dueDate)}
                    </td>
                    <td className="py-2.5">{lesson.progressPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : tab === "assignments" ? (
          report.assignments.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">
              No assignments in this period.
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-black/60 dark:border-white/10 dark:text-white/60">
                  <th className="py-2 pr-4 font-medium">Assignment</th>
                  <th className="py-2 pr-4 font-medium">Course</th>
                  <th className="py-2 pr-4 font-medium">Student</th>
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 pr-4 font-medium">Type</th>
                  <th className="py-2 font-medium">Grade</th>
                </tr>
              </thead>
              <tbody>
                {report.assignments.map((row) => (
                  <tr
                    key={row.takingId}
                    className="border-b border-black/5 dark:border-white/10"
                  >
                    <td className="py-2.5 pr-4 font-medium">{row.title}</td>
                    <td className="py-2.5 pr-4">
                      <Link
                        href={`/courses/${row.courseId}`}
                        className="text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {row.courseTitle}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4">{row.studentName}</td>
                    <td className="py-2.5 pr-4">
                      {formatGradebookDate(row.dueDate)}
                    </td>
                    <td className="py-2.5 pr-4">{row.flow}</td>
                    <td className="py-2.5">{row.gradeLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : (
          <div>
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-black/10 text-black/60 dark:border-white/10 dark:text-white/60">
                  <th className="py-2 pr-4 font-medium">Assignment</th>
                  <th className="py-2 pr-4 font-medium">Date Completed</th>
                  <th className="py-2 pr-4 font-medium">Watch Count</th>
                  <th className="py-2 pr-4 font-medium">Watch Time</th>
                  <th className="py-2 font-medium">Highest Completion</th>
                </tr>
              </thead>
              <tbody>
                {report.videos.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-sm text-black/60 dark:text-white/60"
                    >
                      No video activity in this period.
                    </td>
                  </tr>
                ) : (
                  report.videos.map((v) => (
                    <tr
                      key={v.lessonId}
                      className="border-b border-black/5 dark:border-white/10"
                    >
                      <td className="py-2.5 pr-4 font-medium">
                        <Link
                          href={`/courses/${v.courseId}/${v.lessonId}?tab=video`}
                          className="text-blue-600 hover:underline dark:text-blue-400"
                        >
                          {v.videoTitle}
                        </Link>
                      </td>
                      <td className="py-2.5 pr-4">
                        {formatGradebookDate(v.dueDate)}
                      </td>
                      <td className="py-2.5 pr-4">{v.watchCount}</td>
                      <td className="py-2.5 pr-4">
                        {formatClock(v.watchSeconds)} /{" "}
                        {formatClock(v.durationSeconds)}
                      </td>
                      <td className="py-2.5">{v.highestCompletionPct}%</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
