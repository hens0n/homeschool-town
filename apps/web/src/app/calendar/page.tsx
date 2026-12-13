import Link from "next/link";
import { AddEventButton } from "@/components/add-event-button";
import { AppShell } from "@/components/app-shell";
import { CalendarUndoButton } from "@/components/calendar-undo-button";
import { CalendarView } from "@/components/calendar-view";
import { GoToDate } from "@/components/go-to-date";
import { RescheduleToolsButton } from "@/components/reschedule-tools-button";
import { ShowSkippedLessonsToggle } from "@/components/show-skipped-lessons-toggle";
import { requireParent } from "@/auth/session";
import {
  calendarViewTitle,
  filterCalendarChips,
  formatISODate,
  parseCalendarView,
  rangeForView,
  shiftFocus,
  type CalendarView as CalendarViewMode,
} from "@/domain/calendar";
import {
  appendStudentParam,
  parseStudentFilter,
} from "@/domain/student-filter";
import {
  listCalendarEvents,
  listCalendarLessons,
  listHouseholdCoursesForCalendar,
} from "@/server/calendar";
import { getLastCalendarOperationForParent } from "@/server/calendar-undo";
import {
  listHouseholdStudents,
  resolveStudentFilter,
} from "@/server/profile";

type SearchParams = Promise<{
  view?: string;
  date?: string;
  student?: string;
  skipped?: string;
}>;

const VIEW_LINKS: { key: CalendarViewMode; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "week", label: "Week" },
  { key: "day", label: "Day" },
  { key: "agenda", label: "Agenda" },
];

function parseFocusDate(raw: string | undefined): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return formatISODate(new Date());
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireParent();
  const params = await searchParams;
  const view = parseCalendarView(params.view);
  const focusDate = parseFocusDate(params.date);
  const showSkipped = params.skipped === "1";
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(params.student),
  );
  const { from, to } = rangeForView(focusDate, view);
  const [rawLessons, events, students, householdCourses, lastOp] =
    await Promise.all([
      listCalendarLessons(session.userId, from, to, studentId),
      listCalendarEvents(session.userId, from, to, studentId),
      listHouseholdStudents(session.userId),
      listHouseholdCoursesForCalendar(session.userId),
      getLastCalendarOperationForParent(session.userId),
    ]);
  const chips = filterCalendarChips(rawLessons, showSkipped);

  const prevDate = shiftFocus(focusDate, view, -1);
  const nextDate = shiftFocus(focusDate, view, 1);
  const today = formatISODate(new Date());
  const title = calendarViewTitle(focusDate, view);

  const href = (path: string) => {
    const withStudent = appendStudentParam(path, studentId);
    if (!showSkipped) return withStudent;
    const sep = withStudent.includes("?") ? "&" : "?";
    return `${withStudent}${sep}skipped=1`;
  };

  const skippedBase = appendStudentParam(
    `/calendar?view=${view}&date=${focusDate}`,
    studentId,
  );

  return (
    <AppShell active="calendar">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
        <div className="flex flex-wrap items-center gap-2">
          <AddEventButton
            defaultDate={focusDate}
            students={students}
            defaultStudentId={studentId}
          />
          <RescheduleToolsButton
            defaultDate={focusDate}
            students={students}
            courses={householdCourses}
            defaultStudentId={studentId}
          />
          <CalendarUndoButton lastOperationLabel={lastOp?.label ?? null} />
          <Link
            href={href(`/calendar?view=${view}&date=${today}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Today
          </Link>
          <GoToDate
            pathname="/calendar"
            view={view}
            date={focusDate}
            studentId={studentId}
            showSkipped={showSkipped}
          />
          <Link
            href={href(`/calendar?view=${view}&date=${prevDate}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Prev
          </Link>
          <Link
            href={href(`/calendar?view=${view}&date=${nextDate}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Next
          </Link>
          {VIEW_LINKS.map((item) => (
            <Link
              key={item.key}
              href={href(`/calendar?view=${item.key}&date=${focusDate}`)}
              className={
                view === item.key
                  ? "rounded-md bg-black/5 px-3 py-1.5 text-sm font-medium dark:bg-white/10"
                  : "rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 dark:text-white/60"
              }
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <ShowSkippedLessonsToggle
          checked={showSkipped}
          hrefOn={`${skippedBase}${skippedBase.includes("?") ? "&" : "?"}skipped=1`}
          hrefOff={skippedBase}
        />
      </div>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">{title}</p>
      <div className="mt-6">
        <CalendarView
          view={view}
          focusDate={focusDate}
          chips={chips}
          events={events}
          enableLessonActions
          students={students}
        />
      </div>
    </AppShell>
  );
}
