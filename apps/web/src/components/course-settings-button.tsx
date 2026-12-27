"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  COURSE_COLORS,
  COURSE_GRADE_SCALES,
  DAILY_ORDER_OPTIONS,
  LESSONS_PER_DAY_OPTIONS,
  REPORT_PERIOD_TYPES,
  SCHEDULE_TYPES,
  WEEKDAYS,
  computeProjectedEndDate,
  estimateReportPeriodEndDates,
  formatLessonsPerDay,
  formatLongCourseDate,
  getCourseColorMeta,
  getReportPeriodMeta,
  type CourseGradeScale,
  type Weekday,
} from "@/domain/course-options";
import { updateCourseAction } from "@/server/course-actions";

type StudentOption = {
  id: string;
  name: string;
};

export type CourseSettingsInitialValues = {
  title: string;
  studentUserId: string | null;
  gradeScale: string;
  dailyOrder: number;
  color: string;
  changeScheduleAfterStarting: boolean;
  startDate: string | null;
  scheduleType: string;
  scheduleDays: Weekday[];
  lessonsPerDay: number;
  reportPeriodType: string;
  manuallyManageDates: boolean;
  reportPeriodEndDates: string[];
  productExpiresAt: string | null;
};

function resizeEndDates(existing: string[], count: number): string[] {
  return Array.from({ length: count }, (_, idx) => existing[idx] ?? "");
}

export function CourseSettingsButton({
  courseId,
  initial,
  students,
  totalLessons = 0,
}: {
  courseId: string;
  initial: CourseSettingsInitialValues;
  students: StudentOption[];
  totalLessons?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(initial.title);
  const [studentUserId, setStudentUserId] = useState(
    initial.studentUserId ?? "",
  );
  const [gradeScale, setGradeScale] = useState<CourseGradeScale>(
    initial.gradeScale === "7-point" ? "7-point" : "10-point",
  );
  const [dailyOrder, setDailyOrder] = useState<number>(initial.dailyOrder);
  const [color, setColor] = useState<string>(initial.color);
  const [changeScheduleAfterStarting, setChangeScheduleAfterStarting] =
    useState<boolean>(initial.changeScheduleAfterStarting);
  const [startDate, setStartDate] = useState<string>(initial.startDate ?? "");
  const [scheduleType, setScheduleType] = useState<string>(
    initial.scheduleType,
  );
  const [scheduleDays, setScheduleDays] = useState<Weekday[]>(
    initial.scheduleDays,
  );
  const [lessonsPerDay, setLessonsPerDay] = useState<number>(
    initial.lessonsPerDay,
  );
  const [reportPeriodType, setReportPeriodType] = useState<string>(
    initial.reportPeriodType,
  );
  const [manuallyManageDates, setManuallyManageDates] = useState<boolean>(
    initial.manuallyManageDates,
  );
  const [reportPeriodEndDates, setReportPeriodEndDates] = useState<string[]>(
    resizeEndDates(
      initial.reportPeriodEndDates,
      getReportPeriodMeta(initial.reportPeriodType).count,
    ),
  );
  const [productExpiresAt, setProductExpiresAt] = useState<string>(
    initial.productExpiresAt ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setTitle(initial.title);
    setStudentUserId(initial.studentUserId ?? "");
    setGradeScale(initial.gradeScale === "7-point" ? "7-point" : "10-point");
    setDailyOrder(initial.dailyOrder);
    setColor(initial.color);
    setChangeScheduleAfterStarting(initial.changeScheduleAfterStarting);
    setStartDate(initial.startDate ?? "");
    setScheduleType(initial.scheduleType);
    setScheduleDays(initial.scheduleDays);
    setLessonsPerDay(initial.lessonsPerDay);
    setReportPeriodType(initial.reportPeriodType);
    setManuallyManageDates(initial.manuallyManageDates);
    setReportPeriodEndDates(
      resizeEndDates(
        initial.reportPeriodEndDates,
        getReportPeriodMeta(initial.reportPeriodType).count,
      ),
    );
    setProductExpiresAt(initial.productExpiresAt ?? "");
    setError(null);
    setOpen(true);
  }

  function toggleWeekday(day: Weekday) {
    setScheduleDays((prev) => {
      if (prev.includes(day)) {
        return prev.filter((d) => d !== day);
      }
      return WEEKDAYS.filter((d) => d === day || prev.includes(d));
    });
  }

  const projectedEndDate = computeProjectedEndDate({
    startDate: startDate || null,
    scheduleDays,
    lessonsPerDay,
    totalLessons,
    scheduleType,
  });

  const periodMeta = getReportPeriodMeta(reportPeriodType);
  const estimatedEndDates = estimateReportPeriodEndDates({
    startDate: startDate || null,
    projectedEndDate,
    reportPeriodType,
  });

  function handleReportPeriodTypeChange(nextType: string) {
    setReportPeriodType(nextType);
    const nextMeta = getReportPeriodMeta(nextType);
    setReportPeriodEndDates((prev) => resizeEndDates(prev, nextMeta.count));
  }

  function handleManuallyManageDatesChange(checked: boolean) {
    setManuallyManageDates(checked);
    if (checked && reportPeriodEndDates.every((d) => !d)) {
      setReportPeriodEndDates(estimatedEndDates);
    }
  }

  function handlePeriodEndDateChange(index: number, value: string) {
    setReportPeriodEndDates((prev) => {
      const next = resizeEndDates(prev, periodMeta.count);
      next[index] = value;
      return next;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Course Display Name is required");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await updateCourseAction({
          courseId,
          title: title.trim(),
          studentUserId: studentUserId || null,
          gradeScale,
          dailyOrder,
          color,
          changeScheduleAfterStarting,
          startDate: startDate || null,
          scheduleType,
          scheduleDays,
          lessonsPerDay,
          reportPeriodType,
          manuallyManageDates,
          reportPeriodEndDates: manuallyManageDates
            ? resizeEndDates(reportPeriodEndDates, periodMeta.count)
            : [],
          productExpiresAt: productExpiresAt || null,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not update course",
        );
      }
    });
  }

  const selectedColorMeta = getCourseColorMeta(color);
  const displayedPeriodEndDates = manuallyManageDates
    ? resizeEndDates(reportPeriodEndDates, periodMeta.count)
    : estimatedEndDates;

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        Settings
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Course Settings"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-lg border border-black/15 bg-background shadow-lg dark:border-white/20">
            <div className="shrink-0 border-b border-black/10 px-6 py-4 dark:border-white/10">
              <h2 className="text-lg font-semibold tracking-tight">
                Course Settings
              </h2>
            </div>
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div>
                <label
                  htmlFor="course-settings-title"
                  className="block text-sm font-medium"
                >
                  Course Display Name
                </label>
                <input
                  id="course-settings-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="course-settings-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="course-settings-student"
                    value={studentUserId}
                    onChange={(e) => setStudentUserId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    <option value="">Unassigned</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="course-settings-grade-scale"
                    className="block text-sm font-medium"
                  >
                    Grade Scale
                  </label>
                  <select
                    id="course-settings-grade-scale"
                    value={gradeScale}
                    onChange={(e) =>
                      setGradeScale(e.target.value as CourseGradeScale)
                    }
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {COURSE_GRADE_SCALES.map((scale) => (
                      <option key={scale.value} value={scale.value}>
                        {scale.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="course-settings-daily-order"
                    className="block text-sm font-medium"
                  >
                    Daily Order
                  </label>
                  <select
                    id="course-settings-daily-order"
                    value={dailyOrder}
                    onChange={(e) => setDailyOrder(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {DAILY_ORDER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-black/55 dark:text-white/55">
                    Display order on daily schedule &amp; dashboards.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="course-settings-color"
                    className="block text-sm font-medium"
                  >
                    Course Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 rounded-full ${selectedColorMeta.swatchClass}`}
                    />
                    <select
                      id="course-settings-color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    >
                      {COURSE_COLORS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-black/10 p-3 dark:border-white/10">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={changeScheduleAfterStarting}
                    onChange={(e) =>
                      setChangeScheduleAfterStarting(e.target.checked)
                    }
                  />
                  <span>Change Schedule After Starting</span>
                </label>
                <p className="mt-0.5 pl-6 text-xs text-black/55 dark:text-white/55">
                  Allow schedule changes to shift remaining lessons after work
                  has begun.
                </p>

                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="course-settings-start-date"
                      className="block text-sm font-medium"
                    >
                      Start Date
                    </label>
                    <input
                      id="course-settings-start-date"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="course-settings-schedule-type"
                      className="block text-sm font-medium"
                    >
                      Schedule Type
                    </label>
                    <select
                      id="course-settings-schedule-type"
                      value={scheduleType}
                      onChange={(e) => setScheduleType(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    >
                      {SCHEDULE_TYPES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3">
                  <span className="block text-sm font-medium">School Days</span>
                  <div
                    role="group"
                    aria-label="School Days"
                    className="mt-1.5 flex flex-wrap gap-1.5"
                  >
                    {WEEKDAYS.map((day) => {
                      const active = scheduleDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleWeekday(day)}
                          className={
                            active
                              ? "rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                              : "rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium text-black/70 hover:bg-black/5 dark:border-white/20 dark:text-white/70 dark:hover:bg-white/10"
                          }
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="course-settings-lessons-per-day"
                      className="block text-sm font-medium"
                    >
                      Lessons Per Day
                    </label>
                    <select
                      id="course-settings-lessons-per-day"
                      value={lessonsPerDay}
                      onChange={(e) => setLessonsPerDay(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    >
                      {LESSONS_PER_DAY_OPTIONS.map((count) => (
                        <option key={count} value={count}>
                          {formatLessonsPerDay(count)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="course-settings-report-periods"
                      className="block text-sm font-medium"
                    >
                      Report Periods
                    </label>
                    <select
                      id="course-settings-report-periods"
                      value={reportPeriodType}
                      onChange={(e) =>
                        handleReportPeriodTypeChange(e.target.value)
                      }
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    >
                      {REPORT_PERIOD_TYPES.map((rp) => (
                        <option key={rp.value} value={rp.value}>
                          {rp.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="rounded-md border border-black/10 p-3 dark:border-white/10">
                <p className="text-sm font-medium">
                  Estimated Course Schedule:
                </p>

                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={manuallyManageDates}
                    onChange={(e) =>
                      handleManuallyManageDatesChange(e.target.checked)
                    }
                  />
                  <span>Manually manage period end dates</span>
                </label>

                {periodMeta.count > 0 ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {Array.from({ length: periodMeta.count }, (_, idx) => {
                      const label =
                        periodMeta.count === 1
                          ? `${periodMeta.itemPrefix} ends:`
                          : `${periodMeta.itemPrefix} ${idx + 1} ends:`;
                      const id = `course-settings-period-end-${idx + 1}`;
                      return (
                        <div key={id}>
                          <label
                            htmlFor={id}
                            className="block text-xs font-medium text-black/75 dark:text-white/75"
                          >
                            {label}
                          </label>
                          <input
                            id={id}
                            type="date"
                            disabled={!manuallyManageDates}
                            value={displayedPeriodEndDates[idx] ?? ""}
                            onChange={(e) =>
                              handlePeriodEndDateChange(idx, e.target.value)
                            }
                            className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1 text-sm disabled:opacity-60 dark:border-white/20"
                          />
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                <div className="mt-3 space-y-1 text-sm text-black/75 dark:text-white/75">
                  <p>
                    <span className="font-medium">Projected End Date:</span>{" "}
                    {formatLongCourseDate(projectedEndDate)}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="course-settings-product-expires"
                  className="block text-sm font-medium"
                >
                  Curriculum Access Expires (optional)
                </label>
                <input
                  id="course-settings-product-expires"
                  type="date"
                  value={productExpiresAt}
                  onChange={(e) => setProductExpiresAt(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}
              </div>

              <div className="flex shrink-0 justify-end gap-2 border-t border-black/10 px-6 py-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                >
                  {isPending ? "Saving…" : "Save Course"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
