import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AddAssignmentButton } from "@/components/add-assignment-button";
import { AppShell } from "@/components/app-shell";
import { DeleteLessonButton } from "@/components/delete-lesson-button";
import { EditLessonButton } from "@/components/edit-lesson-button";
import { LessonAssignmentsTable } from "@/components/lesson-assignments-table";
import { LessonBulkActions } from "@/components/lesson-bulk-actions";
import { LessonHelpButton } from "@/components/lesson-help-button";
import { LessonVideoPlayer } from "@/components/lesson-video-player";
import { NotesWorkspace } from "@/components/notes-workspace";
import { StudentShell } from "@/components/student-shell";
import { readSession } from "@/auth/session";
import {
  adjacentLessonHrefs,
  lessonDueLine,
  lessonProgressLabel,
} from "@/domain/courses";
import { formatISODate } from "@/domain/calendar";
import { isLessonLockedByWorkAhead } from "@/domain/settings";
import {
  DEFAULT_COURSE_GRADE_SETTINGS,
  type GradeWeightCategory,
  type ReportPeriodDto,
} from "@/domain/gradebook";
import type { NoteItem, NoteTag } from "@/domain/notes";
import { isUuid } from "@/domain/uuid";
import {
  getLessonForParent,
  getLessonForStudent,
  listAssignmentsForLesson,
  listAssignmentsForLessonAsStudent,
  listLessonsForCourse,
  listLessonsForStudentCourse,
  type ParentLessonAssignmentItem,
  type ParentLessonListItem,
} from "@/server/courses";
import { getCourseGradeSettings } from "@/server/gradebook";
import { listNoteTagsForUser, listNotesForUser } from "@/server/notes";
import { listReportPeriodsForCourse } from "@/server/report-periods";
import { getUserSettings } from "@/server/settings";
import { getLessonVideoInfo, type LessonVideoDto } from "@/server/video";

function parseLessonTab(
  raw: string | undefined,
): "overview" | "video" | "notes" {
  if (raw === "notes") return "notes";
  if (raw === "video") return "video";
  return "overview";
}

function LessonView({
  backHref,
  courseTitle,
  title,
  overview,
  lessons,
  courseId,
  lessonId,
  assignments,
  shell,
  activeTab,
  lessonNotes,
  noteTags,
  lessonVideo,
  reportPeriods = [],
  weightCategories = [],
  lockedByWorkAheadDate = null,
}: {
  backHref: string;
  courseTitle: string;
  title: string;
  overview: string | null;
  lessons: ParentLessonListItem[];
  courseId: string;
  lessonId: string;
  assignments: ParentLessonAssignmentItem[];
  shell: "parent" | "student";
  activeTab: "overview" | "video" | "notes";
  lessonNotes: NoteItem[];
  noteTags: NoteTag[];
  lessonVideo: LessonVideoDto | null;
  reportPeriods?: ReportPeriodDto[];
  weightCategories?: GradeWeightCategory[];
  lockedByWorkAheadDate?: string | null;
}) {
  const current = lessons.find((lesson) => lesson.id === lessonId);
  const nav = adjacentLessonHrefs(courseId, lessons, lessonId);
  const dueLine = lessonDueLine(
    current?.dueLabel ?? null,
    current?.dueDate ?? null,
  );
  const Shell = shell === "parent" ? AppShell : StudentShell;
  const lessonBase = `/courses/${courseId}/${lessonId}`;

  return (
    <Shell active="courses">
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link
          href={backHref}
          className="font-medium text-accent hover:underline"
        >
          Back to {courseTitle}
        </Link>
        <div className="flex gap-4">
          {nav.previousHref ? (
            <Link
              href={nav.previousHref}
              className="font-medium text-accent hover:underline"
            >
              Previous
            </Link>
          ) : null}
          {nav.nextHref ? (
            <Link
              href={nav.nextHref}
              className="font-medium text-accent hover:underline"
            >
              Next
            </Link>
          ) : null}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          {title}
        </h1>
        {shell === "parent" ? (
          <div className="flex flex-wrap gap-2">
            <AddAssignmentButton
              courseId={courseId}
              lessonId={lessonId}
              weightCategories={weightCategories}
            />
            <LessonBulkActions
              courseId={courseId}
              lessonId={lessonId}
              hasAssignments={assignments.length > 0}
              hasIncomplete={assignments.some((a) => a.status === "Incomplete")}
              allSkipped={
                assignments.length > 0 &&
                assignments.every((a) => a.status === "Skipped")
              }
            />
            <EditLessonButton
              courseId={courseId}
              lessonId={lessonId}
              initialTitle={title}
              initialDueDate={current?.dueDate ?? ""}
              initialOverview={overview ?? ""}
            />
            <DeleteLessonButton
              courseId={courseId}
              lessonId={lessonId}
              lessonTitle={title}
            />
          </div>
        ) : (
          <LessonHelpButton
            courseId={courseId}
            lessonId={lessonId}
            lessonTitle={title}
          />
        )}
      </div>
      {dueLine ? <p className="mt-2 text-sm text-muted">{dueLine}</p> : null}
      <p className="mt-2 text-sm text-foreground">
        {lessonProgressLabel(current?.progressPercent ?? null)}
      </p>

      <div
        role="tablist"
        aria-label="Lesson sections"
        className="mt-6 flex gap-2 border-b border-border pb-2 text-sm"
      >
        <Link
          role="tab"
          aria-selected={activeTab === "overview"}
          href={lessonBase}
          className={
            activeTab === "overview"
              ? "rounded-lg bg-accent-soft px-3 py-1.5 font-medium text-accent"
              : "rounded-lg px-3 py-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
          }
        >
          Overview
        </Link>
        <Link
          role="tab"
          aria-selected={activeTab === "video"}
          href={`${lessonBase}?tab=video`}
          className={
            activeTab === "video"
              ? "rounded-lg bg-accent-soft px-3 py-1.5 font-medium text-accent"
              : "rounded-lg px-3 py-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
          }
        >
          Video
        </Link>
        <Link
          role="tab"
          aria-selected={activeTab === "notes"}
          href={`${lessonBase}?tab=notes`}
          className={
            activeTab === "notes"
              ? "rounded-lg bg-accent-soft px-3 py-1.5 font-medium text-accent"
              : "rounded-lg px-3 py-1.5 text-muted hover:bg-surface-muted hover:text-foreground"
          }
        >
          Notes
        </Link>
      </div>

      {lockedByWorkAheadDate ? (
        <div
          role="status"
          className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <h2 className="text-base font-semibold">Lesson Locked Until {lockedByWorkAheadDate}</h2>
          <p className="mt-1 text-amber-900/80 dark:text-amber-100/80">
            Working ahead is currently disabled. Come back on {lockedByWorkAheadDate} or ask your parent to enable Work Ahead in your settings.
          </p>
        </div>
      ) : activeTab === "video" && lessonVideo ? (
        <LessonVideoPlayer initialVideo={lessonVideo} />
      ) : activeTab === "notes" ? (
        <div className="mt-6">
          <NotesWorkspace
            notes={lessonNotes}
            tags={noteTags}
            courses={[
              {
                id: courseId,
                title: courseTitle,
                lessons: [{ id: lessonId, title }],
              },
            ]}
            fixedCourseId={courseId}
            fixedLessonId={lessonId}
          />
        </div>
      ) : (
        <>
          <h2 className="mt-8 text-lg font-medium">Overview</h2>
          {overview ? (
            <p className="mt-2 whitespace-pre-wrap text-sm">{overview}</p>
          ) : (
            <p className="mt-2 text-sm text-muted">
              No overview yet.
            </p>
          )}

          <h2 className="mt-8 text-lg font-medium">Assignments</h2>
          <div className="mt-4">
            <LessonAssignmentsTable
              rows={assignments}
              shell={shell}
              courseId={courseId}
              lessonId={lessonId}
              lessons={lessons.map((l) => ({
                id: l.id,
                title: l.title,
                sortOrder: l.sortOrder,
              }))}
              reportPeriods={reportPeriods}
              weightCategories={weightCategories}
            />
          </div>
        </>
      )}
    </Shell>
  );
}

type LessonPageProps = {
  params: Promise<{ courseId: string; lessonId: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function LessonPage({
  params,
  searchParams,
}: LessonPageProps) {
  const session = await readSession();
  if (!session) {
    redirect("/auth");
  }

  const [{ courseId, lessonId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  if (!isUuid(courseId) || !isUuid(lessonId)) notFound();
  const activeTab = parseLessonTab(query.tab);

  if (session.role === "parent") {
    const lesson = await getLessonForParent(
      session.userId,
      courseId,
      lessonId,
    );
    if (!lesson) notFound();

    const [
      assignmentRows,
      lessons,
      lessonNotes,
      noteTags,
      lessonVideo,
      reportPeriods,
      gradeSettings,
    ] = await Promise.all([
      listAssignmentsForLesson(session.userId, courseId, lessonId),
      listLessonsForCourse(session.userId, courseId),
      activeTab === "notes"
        ? listNotesForUser(session.userId, courseId)
        : Promise.resolve([]),
      activeTab === "notes"
        ? listNoteTagsForUser(session.userId)
        : Promise.resolve([]),
      activeTab === "video"
        ? getLessonVideoInfo(lessonId, session.userId)
        : Promise.resolve(null),
      listReportPeriodsForCourse(session.userId, courseId),
      getCourseGradeSettings(session.userId, courseId),
    ]);

    return (
      <LessonView
        shell="parent"
        backHref={`/courses/${lesson.courseId}`}
        courseTitle={lesson.courseTitle}
        title={lesson.title}
        overview={lesson.overview}
        lessons={lessons}
        courseId={courseId}
        lessonId={lessonId}
        assignments={assignmentRows}
        activeTab={activeTab}
        lessonNotes={lessonNotes}
        noteTags={noteTags}
        lessonVideo={lessonVideo}
        reportPeriods={reportPeriods}
        weightCategories={
          (gradeSettings ?? DEFAULT_COURSE_GRADE_SETTINGS).weightCategories
        }
      />
    );
  }

  if (session.role === "student") {
    const lesson = await getLessonForStudent(
      session.userId,
      courseId,
      lessonId,
    );
    if (!lesson) notFound();

    const [assignmentRows, lessons, lessonNotes, noteTags, lessonVideo, studentSettings] =
      await Promise.all([
        listAssignmentsForLessonAsStudent(session.userId, courseId, lessonId),
        listLessonsForStudentCourse(session.userId, courseId),
        activeTab === "notes"
          ? listNotesForUser(session.userId, courseId)
          : Promise.resolve([]),
        activeTab === "notes"
          ? listNoteTagsForUser(session.userId)
          : Promise.resolve([]),
        activeTab === "video"
          ? getLessonVideoInfo(lessonId, session.userId)
          : Promise.resolve(null),
        getUserSettings(session.userId),
      ]);

    const currentLesson = lessons.find((l) => l.id === lessonId);
    const todayISO = formatISODate(new Date());
    const lockedByWorkAheadDate = isLessonLockedByWorkAhead(
      currentLesson?.dueDate ?? null,
      todayISO,
      studentSettings.workAhead,
    )
      ? (currentLesson?.dueDate ?? null)
      : null;

    return (
      <LessonView
        shell="student"
        backHref={`/student/courses/${lesson.courseId}`}
        courseTitle={lesson.courseTitle}
        title={lesson.title}
        overview={lesson.overview}
        lessons={lessons}
        courseId={courseId}
        lessonId={lessonId}
        assignments={lockedByWorkAheadDate ? [] : assignmentRows}
        activeTab={activeTab}
        lessonNotes={lessonNotes}
        noteTags={noteTags}
        lessonVideo={lockedByWorkAheadDate ? null : lessonVideo}
        lockedByWorkAheadDate={lockedByWorkAheadDate}
      />
    );
  }

  redirect("/auth");
}
