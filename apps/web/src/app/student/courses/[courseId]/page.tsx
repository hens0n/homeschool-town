import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonsTable } from "@/components/lessons-table";
import { NotesWorkspace } from "@/components/notes-workspace";
import { StudentShell } from "@/components/student-shell";
import { requireStudent } from "@/auth/session";
import { formatISODate } from "@/domain/calendar";
import {
  courseResumeLessonHref,
  courseWeekLabel,
  courseWeekNumbers,
} from "@/domain/courses";
import {
  studentCourseGradebookHref,
  studentCourseGradebookLabel,
} from "@/domain/gradebook";
import { parseCourseDetailTab } from "@/domain/notes";
import { isLessonLockedByWorkAhead } from "@/domain/settings";
import { isUuid } from "@/domain/uuid";
import {
  getCourseForStudent,
  listLessonsForStudentCourse,
} from "@/server/courses";
import { listNoteTagsForUser, listNotesForUser } from "@/server/notes";
import { getUserSettings } from "@/server/settings";

type Props = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function StudentCourseDetailPage({
  params,
  searchParams,
}: Props) {
  const session = await requireStudent();
  const [{ courseId }, query] = await Promise.all([params, searchParams]);
  if (!isUuid(courseId)) notFound();
  const activeTab = parseCourseDetailTab(query.tab);
  const course = await getCourseForStudent(session.userId, courseId);
  if (!course) notFound();

  const [lessons, courseNotes, noteTags, studentSettings] = await Promise.all([
    listLessonsForStudentCourse(session.userId, course.id),
    activeTab === "notes"
      ? listNotesForUser(session.userId, course.id)
      : Promise.resolve([]),
    activeTab === "notes"
      ? listNoteTagsForUser(session.userId)
      : Promise.resolve([]),
    getUserSettings(session.userId),
  ]);
  const todayISO = formatISODate(new Date());
  const unlockedLessons = lessons.filter(
    (l) => !isLessonLockedByWorkAhead(l.dueDate, todayISO, studentSettings.workAhead),
  );
  const resumeHref = courseResumeLessonHref(course.id, unlockedLessons);
  const week = courseWeekNumbers(lessons);

  return (
    <StudentShell active="courses">
      <Link
        href="/student/courses"
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Back to Courses
      </Link>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        {course.title}
      </h1>
      {week ? (
        <p className="mt-2 text-sm text-black/60 dark:text-white/60">
          {courseWeekLabel(week.current, week.total)}
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        {studentSettings.allowSeeGrades ? (
          <Link
            href={studentCourseGradebookHref(course.id)}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {studentCourseGradebookLabel()}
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
      </div>
      <div
        role="tablist"
        aria-label="Course sections"
        className="mt-8 flex gap-2 border-b border-black/10 pb-2 text-sm dark:border-white/10"
      >
        <Link
          role="tab"
          aria-selected={activeTab === "lessons"}
          href={`/student/courses/${course.id}`}
          className={
            activeTab === "lessons"
              ? "rounded-md bg-black/5 px-3 py-1.5 font-medium dark:bg-white/10"
              : "rounded-md px-3 py-1.5 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
          }
        >
          Lessons
        </Link>
        <Link
          role="tab"
          aria-selected={activeTab === "notes"}
          href={`/student/courses/${course.id}?tab=notes`}
          className={
            activeTab === "notes"
              ? "rounded-md bg-black/5 px-3 py-1.5 font-medium dark:bg-white/10"
              : "rounded-md px-3 py-1.5 text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
          }
        >
          Notes
        </Link>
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
      ) : (
        <>
          <h2 className="mt-6 text-lg font-semibold tracking-tight">Lessons</h2>
          <div className="mt-4">
            <LessonsTable
              courseId={course.id}
              rows={lessons}
              workAhead={studentSettings.workAhead}
              todayISO={todayISO}
            />
          </div>
        </>
      )}
    </StudentShell>
  );
}
