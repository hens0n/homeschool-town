import Link from "next/link";
import { notFound } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { CoursePlannerWorkspace } from "@/components/course-planner-workspace";
import { formatISODate } from "@/domain/calendar";
import { isUuid } from "@/domain/uuid";
import {
  getCourseForParent,
  listEnrollmentsForCourse,
  listPlannerLessonsForCourse,
} from "@/server/courses";

type CoursePlannerPageProps = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ enrollmentId?: string }>;
};

export default async function CoursePlannerPage({
  params,
  searchParams,
}: CoursePlannerPageProps) {
  const session = await requireParent();
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(courseId)) notFound();
  const course = await getCourseForParent(session.userId, courseId);

  if (!course) {
    notFound();
  }

  const enrollments = await listEnrollmentsForCourse(session.userId, course.id);
  const selectedEnrollment = query.enrollmentId
    ? (enrollments.find((e) => e.id === query.enrollmentId) ??
      enrollments[0] ??
      null)
    : (enrollments[0] ?? null);

  const lessons = await listPlannerLessonsForCourse(
    session.userId,
    course.id,
    selectedEnrollment?.id ?? null,
  );
  const firstDated = lessons.find((l) => l.dueDate != null)?.dueDate;
  const defaultStartDate =
    firstDated ??
    selectedEnrollment?.schoolYearStartDate ??
    formatISODate(new Date());

  return (
    <AppShell active="courses">
      <Link
        href={`/courses/${course.id}`}
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to Course
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {course.title} — Course Planner
      </h1>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {selectedEnrollment
          ? `Student: ${selectedEnrollment.studentName} · School Year: ${selectedEnrollment.schoolYearName}`
          : `Student: ${course.studentName ?? "Unassigned"}`}
      </p>

      {enrollments.length > 1 ? (
        <div
          role="tablist"
          aria-label="Enrolled students"
          className="mt-4 flex flex-wrap gap-2 text-sm"
        >
          {enrollments.map((enrollment) => {
            const active = enrollment.id === selectedEnrollment?.id;
            return (
              <Link
                key={enrollment.id}
                role="tab"
                aria-selected={active}
                href={`/courses/planner/${course.id}?enrollmentId=${enrollment.id}`}
                className={
                  active
                    ? "rounded-md bg-foreground px-3 py-1.5 font-medium text-background"
                    : "rounded-md border border-black/15 px-3 py-1.5 hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                }
              >
                {enrollment.studentName} ({enrollment.schoolYearName})
              </Link>
            );
          })}
        </div>
      ) : null}

      {enrollments.length === 0 && !course.studentUserId ? (
        <div className="mt-6 rounded-lg border border-black/10 p-6 text-sm dark:border-white/15">
          <p className="text-black/75 dark:text-white/75">
            Assign this course to a student for a school year before scheduling
            lesson dates.
          </p>
          <Link
            href={`/courses/${course.id}`}
            className="mt-3 inline-block font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Go back to assign a student
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          <CoursePlannerWorkspace
            key={`${selectedEnrollment?.id ?? "default"}:${lessons.map((l) => `${l.id}:${l.dueDate ?? ""}:${l.skipped}`).join("|")}`}
            courseId={course.id}
            enrollmentId={selectedEnrollment?.id ?? null}
            lessons={lessons}
            defaultStartDate={defaultStartDate}
            scheduleDays={course.scheduleDays}
            lessonsPerDay={course.lessonsPerDay}
          />
        </div>
      )}
    </AppShell>
  );
}
