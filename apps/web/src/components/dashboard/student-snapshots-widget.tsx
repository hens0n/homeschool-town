import Link from "next/link";
import type { StudentSnapshotRow } from "@/domain/dashboard";

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="student-snapshots-heading"
          className="text-base font-semibold tracking-tight"
        >
          Student Snapshots
        </h2>
        <Link
          href="/profile"
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          Manage Students
        </Link>
      </div>

      {snapshots.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted">
          No students in this household yet.
        </p>
      ) : (
        <ul className="mt-4 grid gap-3.5 sm:grid-cols-2">
          {snapshots.map((student) => (
            <li
              key={student.studentId}
              className="rounded-xl border border-border bg-surface-muted/45 p-4 transition-colors hover:border-border-strong"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent"
                  >
                    {getInitials(student.studentName)}
                  </span>
                  <Link
                    href={student.profileHref}
                    className="truncate text-[15px] font-semibold text-foreground hover:text-accent hover:underline"
                  >
                    {student.studentName}
                  </Link>
                </div>
                <span className="shrink-0 rounded-lg bg-surface px-2.5 py-1 text-sm font-semibold tabular-nums text-foreground ring-1 ring-border">
                  {student.averageGradeLabel}
                </span>
              </div>

              <div className="mt-3.5">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {student.completedLessons} of {student.totalLessons} lessons
                  </span>
                  <span className="font-medium tabular-nums text-foreground">
                    {student.completionPercent}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${student.studentName} lesson completion`}
                  aria-valuenow={student.completionPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-border"
                >
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${student.completionPercent}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-surface px-2 py-0.5 font-medium text-muted ring-1 ring-border">
                  {student.courseCount}{" "}
                  {student.courseCount === 1 ? "course" : "courses"}
                </span>
                {student.readyForReviewCount > 0 ? (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
                    {student.readyForReviewCount} to grade
                  </span>
                ) : null}
                {student.lateLessonCount > 0 ? (
                  <span className="rounded-full bg-danger-soft px-2 py-0.5 font-medium text-danger">
                    {student.lateLessonCount} overdue
                  </span>
                ) : null}
                {!activeStudentId ? (
                  <Link
                    href={student.filterHref}
                    className="ml-auto rounded-md px-2 py-0.5 font-medium text-accent transition-colors hover:bg-accent-soft"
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
