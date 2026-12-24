"use client";

import {
  PLAN_GRADE_LEVELS,
  SUBJECT_AREAS,
  getSubjectAreaMeta,
  type PlanGradeLevel,
  type PoolCourse,
  type SubjectAreaKey,
} from "@/domain/high-school-planner";

type PoolTabProps = {
  studentName?: string;
  pool: PoolCourse[];
  isPending: boolean;
  poolFilterSubject: string;
  onPoolFilterSubjectChange: (value: string) => void;
  poolTitle: string;
  onPoolTitleChange: (value: string) => void;
  poolSubject: SubjectAreaKey;
  onPoolSubjectChange: (value: SubjectAreaKey) => void;
  poolCredits: string;
  onPoolCreditsChange: (value: string) => void;
  poolRecGrade: string;
  onPoolRecGradeChange: (value: string) => void;
  poolNotes: string;
  onPoolNotesChange: (value: string) => void;
  poolAddGrade: PlanGradeLevel;
  onPoolAddGradeChange: (value: PlanGradeLevel) => void;
  onCreatePoolCourse: (e: React.FormEvent) => void;
  onQuickAddFromPool: (poolCourse: PoolCourse, gradeLevel: PlanGradeLevel) => void;
  onDeletePoolCourse: (course: PoolCourse) => void;
};

export function PoolTab({
  studentName,
  pool,
  isPending,
  poolFilterSubject,
  onPoolFilterSubjectChange,
  poolTitle,
  onPoolTitleChange,
  poolSubject,
  onPoolSubjectChange,
  poolCredits,
  onPoolCreditsChange,
  poolRecGrade,
  onPoolRecGradeChange,
  poolNotes,
  onPoolNotesChange,
  poolAddGrade,
  onPoolAddGradeChange,
  onCreatePoolCourse,
  onQuickAddFromPool,
  onDeletePoolCourse,
}: PoolTabProps) {
  const filteredPool =
    poolFilterSubject === "all"
      ? pool
      : pool.filter((c) => c.subjectArea === poolFilterSubject);

  return (
    <div className="space-y-6">
      <form
        onSubmit={onCreatePoolCourse}
        className="rounded-lg border border-black/10 p-4 dark:border-white/10"
      >
        <h2 className="text-base font-semibold">Add Course to Pool</h2>
        <p className="text-xs text-black/60 dark:text-white/60">
          Courses in your pool can be reused when planning high school for any of your children.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Course title (e.g. Apologia Biology)"
            value={poolTitle}
            onChange={(e) => onPoolTitleChange(e.target.value)}
            className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm sm:col-span-2 dark:border-white/15"
          />
          <select
            value={poolSubject}
            onChange={(e) =>
              onPoolSubjectChange(e.target.value as SubjectAreaKey)
            }
            className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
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
            value={poolCredits}
            onChange={(e) => onPoolCreditsChange(e.target.value)}
            placeholder="Credits"
            className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
          />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-4">
          <select
            value={poolRecGrade}
            onChange={(e) => onPoolRecGradeChange(e.target.value)}
            className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
          >
            <option value="">Any Grade</option>
            {PLAN_GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                Recommended: {g === 8 ? "8th" : `${g}th`}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Optional notes (curriculum, dual enrollment, etc.)"
            value={poolNotes}
            onChange={(e) => onPoolNotesChange(e.target.value)}
            className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm sm:col-span-2 dark:border-white/15"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Add to Pool
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-medium text-black/60 dark:text-white/60">
            Filter subject:
          </span>
          <select
            value={poolFilterSubject}
            onChange={(e) => onPoolFilterSubjectChange(e.target.value)}
            className="rounded-md border border-black/15 bg-background px-2.5 py-1 text-sm dark:border-white/15"
          >
            <option value="all">All Subjects ({pool.length})</option>
            {SUBJECT_AREAS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-black/60 dark:text-white/60">
            Quick-add to {studentName}’s:
          </span>
          <select
            value={poolAddGrade}
            onChange={(e) =>
              onPoolAddGradeChange(Number(e.target.value) as PlanGradeLevel)
            }
            className="rounded-md border border-black/15 bg-background px-2 py-1 text-sm dark:border-white/15"
          >
            {PLAN_GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                {g === 8 ? "8th Grade" : `${g}th Grade`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/10">
        {filteredPool.length === 0 ? (
          <div className="p-6 text-center text-sm text-black/50 dark:text-white/50">
            No courses in this subject yet. Add one above.
          </div>
        ) : (
          filteredPool.map((course) => {
            const meta = getSubjectAreaMeta(course.subjectArea);
            return (
              <div
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
              >
                <div>
                  <div className="font-medium">{course.title}</div>
                  <div className="text-xs text-black/60 dark:text-white/60">
                    {meta.label} · {course.defaultCredits} credit
                    {course.defaultCredits === 1 ? "" : "s"}
                    {course.recommendedGrade
                      ? ` · Suggested ${course.recommendedGrade}th`
                      : ""}
                    {course.notes ? ` · ${course.notes}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onQuickAddFromPool(course, poolAddGrade)}
                    className="rounded-md border border-blue-600/40 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                  >
                    + Add to {poolAddGrade}th
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => onDeletePoolCourse(course)}
                    className="text-xs text-red-600 hover:underline dark:text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
