import Link from "next/link";
import type { StudentSnapshotRow } from "@/domain/dashboard";

export function StudentSnapshotsWidget({
  snapshots,
  activeStudentId,
}: {
  snapshots: StudentSnapshotRow[];
  activeStudentId?: string | null;
}) {
  return (
    <section
      aria-labelledby="student-snapshots-heading"
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="student-snapshots-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Student Snapshots
        </h2>
        <Link
          href="/profile"
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Manage Students
        </Link>
      </div>

      {snapshots.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No students in this household yet.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {snapshots.map((student) => (
            <li
              key={student.studentId}
              className="rounded-md border border-black/10 p-3 dark:border-white/10"
            >
              <div className="flex items-baseline justify-between gap-2">
                <Link
                  href={student.profileHref}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {student.studentName}
                </Link>
                <span className="text-sm font-semibold">
                  {student.averageGradeLabel}
                </span>
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between text-xs text-black/60 dark:text-white/60">
                  <span>
                    {student.completedLessons} of {student.totalLessons} lessons
                  </span>
                  <span>{student.completionPercent}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${student.studentName} lesson completion`}
                  aria-valuenow={student.completionPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/15"
                >
                  <div
                    className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
                    style={{ width: `${student.completionPercent}%` }}
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-black/70 dark:text-white/70">
                <span>
                  {student.courseCount}{" "}
                  {student.courseCount === 1 ? "course" : "courses"}
                </span>
                {student.readyForReviewCount > 0 ? (
                  <span className="font-medium text-blue-600 dark:text-blue-400">
                    {student.readyForReviewCount} to grade
                  </span>
                ) : null}
                {student.lateLessonCount > 0 ? (
                  <span className="font-medium text-red-600 dark:text-red-400">
                    {student.lateLessonCount} overdue
                  </span>
                ) : null}
                {!activeStudentId ? (
                  <Link
                    href={student.filterHref}
                    className="ml-auto font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Filter
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
