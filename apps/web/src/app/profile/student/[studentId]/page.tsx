import Link from "next/link";
import { notFound } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { DeleteStudentButton } from "@/components/delete-student-button";
import { EditStudentButton } from "@/components/edit-student-button";
import { StudentCoopAheSection } from "@/components/student-coop-ahe-section";
import { StudentCustomizationsSection } from "@/components/student-customizations-section";
import { appendStudentParam } from "@/domain/student-filter";
import { isUuid } from "@/domain/uuid";
import { listCourseProgressOverview } from "@/server/dashboard";
import { getHouseholdStudentProfile } from "@/server/profile";
import { getUserSettings } from "@/server/settings";

type Props = {
  params: Promise<{ studentId: string }>;
};

export default async function StudentProfileDetailPage({ params }: Props) {
  const session = await requireParent();
  const { studentId } = await params;
  if (!isUuid(studentId)) notFound();
  const student = await getHouseholdStudentProfile(session.userId, studentId);

  if (!student) {
    notFound();
  }

  const [courses, studentSettings] = await Promise.all([
    listCourseProgressOverview(session.userId, student.id),
    getUserSettings(student.id),
  ]);

  return (
    <AppShell active="profile">
      <Link
        href="/profile"
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to Parent Profile
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {student.name}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <EditStudentButton
            studentId={student.id}
            initialName={student.name}
            initialEmail={student.email}
          />
          <DeleteStudentButton
            studentId={student.id}
            studentName={student.name}
          />
        </div>
      </div>

      <section aria-labelledby="student-info-heading" className="mt-6">
        <h2
          id="student-info-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Student Info
        </h2>
        <dl className="mt-3 space-y-3 text-sm">
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Name
            </dt>
            <dd className="mt-1">{student.name}</dd>
          </div>
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Email
            </dt>
            <dd className="mt-1">{student.email}</dd>
          </div>
          <div>
            <dt className="font-medium text-black/50 dark:text-white/50">
              Role
            </dt>
            <dd className="mt-1">Student</dd>
          </div>
        </dl>
      </section>

      <nav
        aria-label="Student shortcuts"
        className="mt-6 flex flex-wrap gap-4 text-sm"
      >
        <Link
          href={appendStudentParam("/assignments", student.id)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Assignments
        </Link>
        <Link
          href={appendStudentParam("/calendar", student.id)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Calendar
        </Link>
        <Link
          href={appendStudentParam("/gradebook", student.id)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Gradebook
        </Link>
        <Link
          href={appendStudentParam("/reports", student.id)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Reports
        </Link>
      </nav>

      <StudentCustomizationsSection
        studentId={student.id}
        initialSettings={studentSettings}
      />

      <StudentCoopAheSection
        studentId={student.id}
        initialCoopCode={student.coopCode}
        initialCoopName={student.coopName}
        initialAheEnrolled={student.aheEnrolled}
        initialAheReviewRequestedAt={student.aheReviewRequestedAt}
      />

      <section aria-labelledby="assigned-courses-heading" className="mt-8">
        <h2
          id="assigned-courses-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Assigned Courses
        </h2>
        {courses.length === 0 ? (
          <p className="mt-3 text-sm text-black/60 dark:text-white/60">
            No assigned courses.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
            {courses.map((course) => (
              <li
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <Link
                    href={course.href}
                    className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    {course.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
                    {course.weekLabel ? `${course.weekLabel} · ` : ""}
                    {course.gradeLabel}
                  </p>
                </div>
                <Link
                  href={`/gradebook/${course.id}`}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Gradebook
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
