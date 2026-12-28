"use client";

import {
  HONORS_LEVELS,
  PLAN_GRADE_LEVELS,
  SUBJECT_AREAS,
  getSubjectAreaMeta,
  gradeLevelLabel,
  honorsLevelLabel,
  honorsLevelShortLabel,
  type HighSchoolPlanRecord,
  type HonorsLevel,
  type PlanGradeLevel,
  type PlannedCourse,
  type PlannedCourseStatus,
  type PlannerLinkedCourseOption,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
  type summarizePlanCredits,
} from "@/domain/high-school-planner";

type PlanCreditSummary = ReturnType<typeof summarizePlanCredits>;

function statusLabel(status: PlannedCourseStatus): string {
  if (status === "completed") return "Completed";
  if (status === "in_progress") return "In Progress";
  return "Planned";
}

function statusPillClasses(status: PlannedCourseStatus): string {
  if (status === "completed") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
  }
  if (status === "in_progress") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
  }
  return "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300";
}

type PlanTabProps = {
  studentName?: string;
  plan: HighSchoolPlanRecord;
  pool: PoolCourse[];
  summary: PlanCreditSummary;
  isPending: boolean;
  trackName: string;
  onTrackNameChange: (value: string) => void;
  graduationYearInput: string;
  onGraduationYearChange: (value: string) => void;
  targetsDraft: SubjectTargets;
  onTargetsDraftChange: (updater: (prev: SubjectTargets) => SubjectTargets) => void;
  showTargetEditor: boolean;
  onToggleTargetEditor: () => void;
  onApplyPreset: (presetKey: TrackPresetKey) => void;
  onSaveSettings: () => void;
  showEighthGrade: boolean;
  onShowEighthGradeChange: (value: boolean) => void;
  addingForGrade: PlanGradeLevel | null;
  onToggleAddForGrade: (grade: PlanGradeLevel | null) => void;
  selectedPoolId: string;
  onSelectedPoolIdChange: (value: string) => void;
  customCourseTitle: string;
  onCustomCourseTitleChange: (value: string) => void;
  customCourseSubject: SubjectAreaKey;
  onCustomCourseSubjectChange: (value: SubjectAreaKey) => void;
  customCourseCredits: string;
  onCustomCourseCreditsChange: (value: string) => void;
  customCourseNotes: string;
  onCustomCourseNotesChange: (value: string) => void;
  onAddCourseToPlan: (gradeLevel: PlanGradeLevel) => void;
  onCycleStatus: (course: PlannedCourse) => void;
  onMoveGrade: (course: PlannedCourse, newGrade: PlanGradeLevel) => void;
  onLinkCourse: (course: PlannedCourse, courseId: string | null) => void;
  onChangeHonorsLevel: (course: PlannedCourse, level: HonorsLevel) => void;
  availableCourses: PlannerLinkedCourseOption[];
  onDeletePlannedCourse: (course: PlannedCourse) => void;
};

export function PlanTab({
  studentName,
  plan,
  pool,
  summary,
  isPending,
  trackName,
  onTrackNameChange,
  graduationYearInput,
  onGraduationYearChange,
  targetsDraft,
  onTargetsDraftChange,
  showTargetEditor,
  onToggleTargetEditor,
  onApplyPreset,
  onSaveSettings,
  showEighthGrade,
  onShowEighthGradeChange,
  addingForGrade,
  onToggleAddForGrade,
  selectedPoolId,
  onSelectedPoolIdChange,
  customCourseTitle,
  onCustomCourseTitleChange,
  customCourseSubject,
  onCustomCourseSubjectChange,
  customCourseCredits,
  onCustomCourseCreditsChange,
  customCourseNotes,
  onCustomCourseNotesChange,
  onAddCourseToPlan,
  onCycleStatus,
  onMoveGrade,
  onLinkCourse,
  onChangeHonorsLevel,
  availableCourses,
  onDeletePlannedCourse,
}: PlanTabProps) {
  const visibleGrades: PlanGradeLevel[] = showEighthGrade
    ? [8, 9, 10, 11, 12]
    : [9, 10, 11, 12];

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-black/10 p-4 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              Credit Requirements ({studentName})
            </h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              Starts with Alabama’s 24-credit diploma standard. Customize credits per subject area anytime.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => onApplyPreset("alabama_option_a")}
              className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              Alabama Option A (24)
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => onApplyPreset("alabama_option_b")}
              className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
            >
              Alabama Option B Workforce (24)
            </button>
            <button
              type="button"
              onClick={onToggleTargetEditor}
              className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
            >
              {showTargetEditor ? "Hide Editor" : "Customize Credits"}
            </button>
          </div>
        </div>

        {showTargetEditor ? (
          <div className="mt-4 rounded-md border border-black/10 bg-black/[0.02] p-4 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-black/70 dark:text-white/70">
                  Plan / Track Name
                </span>
                <input
                  type="text"
                  value={trackName}
                  onChange={(e) => onTrackNameChange(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-black/70 dark:text-white/70">
                  Target Graduation Year (optional)
                </span>
                <input
                  type="number"
                  min={2020}
                  max={2050}
                  placeholder="e.g. 2030"
                  value={graduationYearInput}
                  onChange={(e) => onGraduationYearChange(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                />
              </label>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {SUBJECT_AREAS.map((area) => (
                <label key={area.key} className="block text-xs">
                  <span className="font-medium text-black/80 dark:text-white/80">
                    {area.shortLabel}
                  </span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="20"
                    value={targetsDraft[area.key]}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onTargetsDraftChange((prev) => ({
                        ...prev,
                        [area.key]: Number.isFinite(val) && val >= 0 ? val : 0,
                      }));
                    }}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                  />
                </label>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs text-black/60 dark:text-white/60">
                Total Target Credits: <strong>{summary.totalTarget}</strong>
              </span>
              <button
                type="button"
                disabled={isPending}
                onClick={onSaveSettings}
                className="rounded-md bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Save Requirements"}
              </button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {summary.subjects.map((sub) => {
            const pct =
              sub.target > 0
                ? Math.min(100, Math.round((sub.total / sub.target) * 100))
                : 100;
            return (
              <div
                key={sub.key}
                className="rounded-md border border-black/10 p-3 dark:border-white/10"
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{sub.shortLabel}</span>
                  <span
                    className={
                      sub.met
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-black/70 dark:text-white/70"
                    }
                  >
                    {sub.total} / {sub.target}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className={
                      sub.met
                        ? "h-full rounded-full bg-emerald-500"
                        : "h-full rounded-full bg-blue-500"
                    }
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-1 text-[11px] text-black/50 dark:text-white/50">
                  {sub.met
                    ? "Requirement met"
                    : `${sub.remaining} credit${sub.remaining === 1 ? "" : "s"} needed`}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">4-Year Course Plan</h2>
        <label className="inline-flex items-center gap-2 text-xs text-black/70 dark:text-white/70">
          <input
            type="checkbox"
            checked={showEighthGrade}
            onChange={(e) => onShowEighthGradeChange(e.target.checked)}
          />
          Show 8th Grade (Prior HS Credit, e.g. Algebra I)
        </label>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visibleGrades.map((grade) => {
          const gradeCourses = plan.plannedCourses.filter(
            (c) => c.gradeLevel === grade,
          );
          const gradeCredits = summary.creditsByGrade[grade];
          const isAddingHere = addingForGrade === grade;

          return (
            <div
              key={grade}
              className="flex flex-col rounded-lg border border-black/10 p-4 dark:border-white/10"
            >
              <div className="flex items-center justify-between border-b border-black/10 pb-2 dark:border-white/10">
                <div>
                  <h3 className="text-sm font-semibold">
                    {gradeLevelLabel(grade)}
                  </h3>
                  <p className="text-xs text-black/55 dark:text-white/55">
                    {gradeCredits} credit{gradeCredits === 1 ? "" : "s"} planned
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onToggleAddForGrade(isAddingHere ? null : grade)
                  }
                  className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  {isAddingHere ? "Cancel" : "+ Add Course"}
                </button>
              </div>

              {isAddingHere ? (
                <div className="mt-3 space-y-2.5 rounded-md border border-blue-500/30 bg-blue-50/40 p-3 text-xs dark:bg-blue-950/20">
                  <label className="block">
                    <span className="font-medium">Pick from Course Pool</span>
                    <select
                      value={selectedPoolId}
                      onChange={(e) => onSelectedPoolIdChange(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-2 py-1.5 text-sm dark:border-white/15"
                    >
                      <option value="">— Or enter a custom course below —</option>
                      {pool.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title} ({getSubjectAreaMeta(p.subjectArea).shortLabel} ·{" "}
                          {p.defaultCredits} cr)
                        </option>
                      ))}
                    </select>
                  </label>

                  {!selectedPoolId ? (
                    <div className="space-y-2 border-t border-black/10 pt-2 dark:border-white/10">
                      <input
                        type="text"
                        placeholder="Custom course title (e.g. Dual Enrollment Calc)"
                        value={customCourseTitle}
                        onChange={(e) =>
                          onCustomCourseTitleChange(e.target.value)
                        }
                        className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={customCourseSubject}
                          onChange={(e) =>
                            onCustomCourseSubjectChange(
                              e.target.value as SubjectAreaKey,
                            )
                          }
                          className="rounded-md border border-black/15 bg-background px-2 py-1.5 text-sm dark:border-white/15"
                        >
                          {SUBJECT_AREAS.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.shortLabel}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          max="10"
                          value={customCourseCredits}
                          onChange={(e) =>
                            onCustomCourseCreditsChange(e.target.value)
                          }
                          placeholder="Credits"
                          className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Optional notes"
                        value={customCourseNotes}
                        onChange={(e) =>
                          onCustomCourseNotesChange(e.target.value)
                        }
                        className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                      />
                    </div>
                  ) : null}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => onAddCourseToPlan(grade)}
                      className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      Add to {gradeLevelLabel(grade)}
                    </button>
                  </div>
                </div>
              ) : null}

              <div className="mt-3 space-y-2">
                {gradeCourses.length === 0 ? (
                  <p className="py-4 text-center text-xs text-black/45 dark:text-white/45">
                    No courses planned yet for this grade.
                  </p>
                ) : (
                  gradeCourses.map((course) => {
                    const meta = getSubjectAreaMeta(course.subjectArea);
                    return (
                      <div
                        key={course.id}
                        className="rounded-md border border-black/10 p-2.5 text-sm dark:border-white/10"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-medium">{course.title}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-black/60 dark:text-white/60">
                              <span>{meta.shortLabel}</span>
                              <span>·</span>
                              <span>{course.credits} cr</span>
                              {honorsLevelShortLabel(
                                course.honorsLevel ?? "standard",
                              ) ? (
                                <>
                                  <span>·</span>
                                  <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10.5px] font-medium text-accent">
                                    {honorsLevelShortLabel(
                                      course.honorsLevel ?? "standard",
                                    )}
                                  </span>
                                </>
                              ) : null}
                              {course.linkedCourseTitle ? (
                                <>
                                  <span>·</span>
                                  <span className="font-medium text-foreground">
                                    {course.linkedLetter &&
                                    course.linkedGradePercent != null
                                      ? `${course.linkedLetter} (${course.linkedGradePercent}%)`
                                      : "Linked"}
                                    {course.linkedTotalLessons != null &&
                                    course.linkedTotalLessons > 0
                                      ? ` · ${course.linkedCompletedLessons ?? 0}/${course.linkedTotalLessons} lessons`
                                      : ""}
                                  </span>
                                </>
                              ) : null}
                            </div>
                            {course.notes ? (
                              <div className="mt-1 text-xs text-black/50 dark:text-white/50">
                                {course.notes}
                              </div>
                            ) : null}
                          </div>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => onCycleStatus(course)}
                            title="Click to change status"
                            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusPillClasses(course.status)}`}
                          >
                            {statusLabel(course.status)}
                          </button>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-2 text-xs dark:border-white/5">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Move ${course.title} to grade`}
                              value={course.gradeLevel}
                              disabled={isPending}
                              onChange={(e) =>
                                onMoveGrade(
                                  course,
                                  Number(e.target.value) as PlanGradeLevel,
                                )
                              }
                              className="rounded border border-black/15 bg-background px-1.5 py-0.5 text-xs dark:border-white/15"
                            >
                              {PLAN_GRADE_LEVELS.map((g) => (
                                <option key={g} value={g}>
                                  {g === 8 ? "8th (Prior)" : `${g}th Grade`}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label={`Course level for ${course.title}`}
                              value={course.honorsLevel ?? "standard"}
                              disabled={isPending}
                              onChange={(e) =>
                                onChangeHonorsLevel(
                                  course,
                                  e.target.value as HonorsLevel,
                                )
                              }
                              className="rounded border border-black/15 bg-background px-1.5 py-0.5 text-xs dark:border-white/15"
                            >
                              {HONORS_LEVELS.map((lvl) => (
                                <option key={lvl} value={lvl}>
                                  {honorsLevelLabel(lvl)}
                                </option>
                              ))}
                            </select>
                            {availableCourses.length > 0 ? (
                              <select
                                aria-label={`Link enrolled course for ${course.title}`}
                                value={course.courseId ?? ""}
                                disabled={isPending}
                                onChange={(e) =>
                                  onLinkCourse(
                                    course,
                                    e.target.value ? e.target.value : null,
                                  )
                                }
                                className="rounded border border-black/15 bg-background px-1.5 py-0.5 text-xs dark:border-white/15"
                              >
                                <option value="">Not linked</option>
                                {availableCourses.map((ac) => (
                                  <option key={ac.id} value={ac.id}>
                                    {ac.title}
                                    {ac.letter ? ` (${ac.letter})` : ""}
                                  </option>
                                ))}
                              </select>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => onDeletePlannedCourse(course)}
                            className="text-xs text-red-600 hover:underline dark:text-red-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
