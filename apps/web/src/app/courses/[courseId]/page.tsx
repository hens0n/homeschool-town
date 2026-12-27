import Link from "next/link";
import { notFound } from "next/navigation";
import { AddLessonButton } from "@/components/add-lesson-button";
import { AppShell } from "@/components/app-shell";
import { CourseEnrollmentsSection } from "@/components/course-enrollments-section";
import { CourseSettingsButton } from "@/components/course-settings-button";
import { CourseStatusButtons } from "@/components/course-status-buttons";
import { LessonsTable } from "@/components/lessons-table";
import { NotesWorkspace } from "@/components/notes-workspace";
import { requireParent } from "@/auth/session";
import {
  COURSE_GRADE_SCALES,
  computeProjectedEndDate,
  formatDailyOrder,
  formatLessonsPerDay,
  formatLongCourseDate,
  getCourseColorMeta,
  getReportPeriodMeta,
} from "@/domain/course-options";
import {
  courseResumeLessonHref,
  courseWeekLabel,
  courseWeekNumbers,
} from "@/domain/courses";
import {
  parentCourseGradebookHref,
  parentCourseGradebookLabel,
} from "@/domain/gradebook";
import { parseCourseDetailTab } from "@/domain/notes";
import { isUuid } from "@/domain/uuid";
import {
  getCourseForParent,
  listEnrollmentsForCourse,
  listLessonsForCourse,
} from "@/server/courses";
import { listNoteTagsForUser, listNotesForUser } from "@/server/notes";
import { listHouseholdStudents } from "@/server/profile";
import { listSchoolYearsForParent } from "@/server/school-years";

type CourseDetailPageProps = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function CourseDetailPage({
  params,
  searchParams,
}: CourseDetailPageProps) {
  const session = await requireParent();
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(courseId)) notFound();
  const activeTab = parseCourseDetailTab(query.tab);
  const course = await getCourseForParent(session.userId, courseId);

  if (!course) {
    notFound();
  }

  const [lessons, students, schoolYears, enrollments, courseNotes, noteTags] =
    await Promise.all([
      listLessonsForCourse(session.userId, course.id),
      listHouseholdStudents(session.userId),
      listSchoolYearsForParent(session.userId),
      listEnrollmentsForCourse(session.userId, course.id),
      activeTab === "notes"
        ? listNotesForUser(session.userId, course.id)
        : Promise.resolve([]),
      activeTab === "notes"
        ? listNoteTagsForUser(session.userId)
        : Promise.resolve([]),
    ]);
  const resumeHref = courseResumeLessonHref(course.id, lessons);
  const week = courseWeekNumbers(lessons);
  const colorMeta = getCourseColorMeta(course.color);
  const gradeScaleLabel =
    COURSE_GRADE_SCALES.find((s) => s.value === course.gradeScale)?.label ??
    course.gradeScale;
  const reportPeriodMeta = getReportPeriodMeta(course.reportPeriodType);
  const projectedEndDate = computeProjectedEndDate({
    startDate: course.startDate,
    scheduleDays: course.scheduleDays,
    lessonsPerDay: course.lessonsPerDay,
    totalLessons: lessons.length,
    scheduleType: course.scheduleType,
  });

  return (
    <AppShell active="courses">
      <Link
        href="/courses"
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to Courses
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span
          aria-hidden="true"
          title={colorMeta.label}
          className={`h-3.5 w-3.5 shrink-0 rounded-full ${colorMeta.swatchClass}`}
        />
        <h1 className="text-2xl font-semibold tracking-tight">
          {course.title}
        </h1>
        {course.status !== "active" ? (
          <span className="rounded-full bg-black/10 px-2.5 py-0.5 text-xs font-medium capitalize dark:bg-white/15">
            {course.status}
          </span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {enrollments.length > 0
          ? `Assigned: ${enrollments.map((e) => `${e.studentName} (${e.schoolYearName})`).join(", ")}`
          : `Student: ${course.studentName ?? "Unassigned"}`}
      </p>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-black/60 dark:text-white/60">
        <span>Grade Scale: {gradeScaleLabel}</span>
        <span>Daily Order: {formatDailyOrder(course.dailyOrder)}</span>
        <span>Color: {colorMeta.label}</span>
        <span>{formatLessonsPerDay(course.lessonsPerDay)}</span>
        <span>Report Periods: {reportPeriodMeta.label}</span>
        {course.startDate ? (
          <span>Start Date: {formatLongCourseDate(course.startDate)}</span>
        ) : null}
        {projectedEndDate ? (
          <span>
            Projected End Date: {formatLongCourseDate(projectedEndDate)}
          </span>
        ) : null}
        {course.productExpiresAt ? (
          <span>
            Access Expires: {formatLongCourseDate(course.productExpiresAt)}
          </span>
        ) : null}
      </p>
      {week ? (
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          {courseWeekLabel(week.current, week.total)}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
        <Link
          href={`/courses/planner/${course.id}`}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Course Schedule
        </Link>
        {course.studentUserId ? (
          <Link
            href={parentCourseGradebookHref(course.id)}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {parentCourseGradebookLabel()}
          </Link>
        ) : null}
        {resumeHref ? (
          <Link
            href={resumeHref}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Resume
          </Link>
        ) : null}
        <AddLessonButton
          courseId={course.id}
          variant={lessons.length === 0 ? "primary" : "secondary"}
        />
        <CourseSettingsButton
          courseId={course.id}
          initial={{
            title: course.title,
            studentUserId: course.studentUserId,
            gradeScale: course.gradeScale,
            dailyOrder: course.dailyOrder,
            color: course.color,
            changeScheduleAfterStarting: course.changeScheduleAfterStarting,
            startDate: course.startDate,
            scheduleType: course.scheduleType,
            scheduleDays: course.scheduleDays,
            lessonsPerDay: course.lessonsPerDay,
            reportPeriodType: course.reportPeriodType,
            manuallyManageDates: course.manuallyManageDates,
            reportPeriodEndDates: course.reportPeriodEndDates,
            productExpiresAt: course.productExpiresAt,
          }}
          students={students}
          totalLessons={lessons.length}
        />
        <CourseStatusButtons
          courseId={course.id}
          status={course.status}
          hasAssignedStudent={Boolean(course.studentUserId)}
          hasEnrollments={enrollments.length > 0}
        />
      </div>
      <CourseEnrollmentsSection
        courseId={course.id}
        enrollments={enrollments}
        students={students}
        schoolYears={schoolYears}
      />
      <div
        role="tablist"
        aria-label="Course sections"
        className="mt-8 flex flex-wrap gap-2 border-b border-black/10 pb-2 text-sm dark:border-white/10"
      >
        {(
          [
            { key: "lessons", label: "Lessons", href: `/courses/${course.id}` },
            {
              key: "notes",
              label: "Notes",
              href: `/courses/${course.id}?tab=notes`,
            },
            {
              key: "teacher",
              label: "Teacher",
              href: `/courses/${course.id}?tab=teacher`,
            },
            {
              key: "info",
              label: "Course Information",
              href: `/courses/${course.id}?tab=info`,
            },
            {
              key: "resources",
              label: "Course Resources",
              href: `/courses/${course.id}?tab=resources`,
            },
          ] as const
        ).map((item) => (
          <Link
            key={item.key}
            role="tab"
            aria-selected={activeTab === item.key}
            href={item.href}
            className={
              activeTab === item.key
                ? "rounded-md bg-black/5 px-3 py-1.5 font-medium dark:bg-white/10"
                : "rounded-md px-3 py-1.5 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            }
          >
            {item.label}
          </Link>
        ))}
      </div>
      {activeTab === "notes" ? (
        <div className="mt-6">
          <NotesWorkspace
            notes={courseNotes}
            tags={noteTags}
            courses={[
              {
                id: course.id,
                title: course.title,
                lessons: lessons.map((l) => ({ id: l.id, title: l.title })),
              },
            ]}
            fixedCourseId={course.id}
          />
        </div>
      ) : activeTab === "teacher" ? (
        <section aria-label="Instructor Bio" className="mt-6 space-y-2 text-sm">
          <h2 className="text-lg font-semibold tracking-tight">
            {course.teacherName ?? "Instructor"}
          </h2>
          <p className="text-black/75 dark:text-white/75">
            {course.teacherBio ??
              "No instructor biography is listed for this course yet."}
          </p>
        </section>
      ) : activeTab === "info" ? (
        <section
          aria-label="Course Information"
          className="mt-6 space-y-3 text-sm"
        >
          <h2 className="text-lg font-semibold tracking-tight">
            Course Overview
          </h2>
          <p className="text-black/75 dark:text-white/75">
            {course.courseInfo ??
              "No course overview has been added for this course yet."}
          </p>
        </section>
      ) : activeTab === "resources" ? (
        <section aria-label="Course Resources" className="mt-6">
          <h2 className="text-lg font-semibold tracking-tight">
            Course Resources
          </h2>
          {course.resources.length === 0 ? (
            <p className="mt-3 text-sm text-black/60 dark:text-white/60">
              No course resources available.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-black/10 bg-black/[0.02] dark:border-white/10 dark:bg-white/[0.04]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Resource Name</th>
                    <th className="px-4 py-3 font-medium">Section</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {course.resources.map((res) => (
                    <tr
                      key={res.title}
                      className="border-b border-black/5 last:border-0 dark:border-white/5"
                    >
                      <td className="px-4 py-3 font-medium">{res.title}</td>
                      <td className="px-4 py-3">{res.relatesTo}</td>
                      <td className="px-4 py-3">{res.type}</td>
                      <td className="px-4 py-3">
                        <a
                          href={res.url}
                          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                        >
                          Open
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <>
          <h2 className="mt-6 text-lg font-semibold tracking-tight">Lessons</h2>
          <div className="mt-4">
            {lessons.length === 0 ? (
              <div className="rounded-lg border border-dashed border-black/15 p-6 text-center dark:border-white/20">
                <p className="text-sm text-black/60 dark:text-white/60">
                  No lessons yet. Click <strong>Add Lesson</strong> above to
                  create your first lesson.
                </p>
              </div>
            ) : (
              <LessonsTable courseId={course.id} rows={lessons} />
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}
