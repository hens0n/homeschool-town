"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CourseEnrollmentItem } from "@/server/courses";
import {
  enrollStudentInCourseAction,
  removeEnrollmentAction,
  updateEnrollmentStatusAction,
} from "@/server/course-actions";
import type { SchoolYearItem } from "@/server/school-years";

type StudentOption = {
  id: string;
  name: string;
};

export function CourseEnrollmentsSection({
  courseId,
  enrollments,
  students,
  schoolYears,
}: {
  courseId: string;
  enrollments: CourseEnrollmentItem[];
  students: StudentOption[];
  schoolYears: SchoolYearItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [studentUserId, setStudentUserId] = useState(students[0]?.id ?? "");
  const [schoolYearId, setSchoolYearId] = useState(
    schoolYears.find((sy) => sy.isActive)?.id ?? schoolYears[0]?.id ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setStudentUserId(students[0]?.id ?? "");
    setSchoolYearId(
      schoolYears.find((sy) => sy.isActive)?.id ?? schoolYears[0]?.id ?? "",
    );
    setError(null);
    setOpen(true);
  }

  function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!studentUserId) {
      setError("Select a student");
      return;
    }
    if (!schoolYearId) {
      setError("Select a school year");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await enrollStudentInCourseAction({
          courseId,
          studentUserId,
          schoolYearId,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not assign student",
        );
      }
    });
  }

  function handleStatus(
    enrollmentId: string,
    status: "active" | "completed" | "unassigned",
  ) {
    startTransition(async () => {
      await updateEnrollmentStatusAction({ enrollmentId, courseId, status });
      router.refresh();
    });
  }

  function handleRemove(enrollmentId: string) {
    startTransition(async () => {
      await removeEnrollmentAction({ enrollmentId, courseId });
      router.refresh();
    });
  }

  const canAssign = students.length > 0 && schoolYears.length > 0;

  return (
    <section
      aria-label="Student Enrollments"
      className="mt-6 rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">
            Student Assignments
          </h2>
          <p className="text-xs text-black/60 dark:text-white/60">
            Assign this course to a student for a school year, then schedule
            lesson dates for that student.
          </p>
        </div>
        <button
          type="button"
          onClick={openDialog}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background hover:opacity-90"
        >
          Assign to Student
        </button>
      </div>

      {enrollments.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          Not assigned to any students yet. Add your lessons, then click{" "}
          <strong>Assign to Student</strong> to enroll a student for a school
          year and schedule dates.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-black/10 text-sm dark:divide-white/10">
          {enrollments.map((enrollment) => (
            <li
              key={enrollment.id}
              className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{enrollment.studentName}</span>
                <span className="text-black/60 dark:text-white/60">
                  · {enrollment.schoolYearName}
                </span>
                {enrollment.status !== "active" ? (
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs font-medium capitalize dark:bg-white/15">
                    {enrollment.status}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/courses/planner/${courseId}?enrollmentId=${enrollment.id}`}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Schedule Dates
                </Link>
                {enrollment.status !== "completed" ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatus(enrollment.id, "completed")}
                    className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Mark Complete
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleStatus(enrollment.id, "active")}
                    className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Reactivate
                  </button>
                )}
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleRemove(enrollment.id)}
                  className="rounded-md border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-50 dark:text-red-400"
                >
                  Unassign
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <div
          role="dialog"
          aria-label="Assign to Student"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Assign Course to Student
            </h2>
            {!canAssign ? (
              <div className="mt-4 space-y-4 text-sm">
                <p className="text-black/70 dark:text-white/70">
                  {students.length === 0
                    ? "Add a student in Profile before assigning a course."
                    : "Create a school year in Profile before assigning a course."}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium dark:border-white/20"
                  >
                    Close
                  </button>
                  <Link
                    href="/profile"
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background"
                  >
                    Go to Profile
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEnroll} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="enroll-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="enroll-student"
                    required
                    value={studentUserId}
                    onChange={(e) => setStudentUserId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="enroll-school-year"
                    className="block text-sm font-medium"
                  >
                    School Year
                  </label>
                  <select
                    id="enroll-school-year"
                    required
                    value={schoolYearId}
                    onChange={(e) => setSchoolYearId(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {schoolYears.map((sy) => (
                      <option key={sy.id} value={sy.id}>
                        {sy.name}
                        {sy.isActive ? " (Active)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {error ? (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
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
                    Assign Student
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
