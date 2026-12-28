import Link from "next/link";
import { AddEventButton } from "@/components/add-event-button";
import { CalendarExportButton } from "@/components/calendar-export-button";
import { CalendarView } from "@/components/calendar-view";
import { GoToDate } from "@/components/go-to-date";
import { ShowSkippedLessonsToggle } from "@/components/show-skipped-lessons-toggle";
import { StudentShell } from "@/components/student-shell";
import { requireStudent } from "@/auth/session";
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
  listCalendarEventsForStudent,
  listCalendarLessonsForStudent,
} from "@/server/calendar";
import { getCalendarFeedToken } from "@/server/calendar-feed";

type SearchParams = Promise<{
  view?: string;
  date?: string;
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

export default async function StudentCalendarPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireStudent();
  const params = await searchParams;
  const view = parseCalendarView(params.view);
  const focusDate = parseFocusDate(params.date);
  const showSkipped = params.skipped === "1";
  const { from, to } = rangeForView(focusDate, view);
  const [rawLessons, events, feedToken] = await Promise.all([
    listCalendarLessonsForStudent(session.userId, from, to),
    listCalendarEventsForStudent(session.userId, from, to),
    getCalendarFeedToken(session.userId),
  ]);
  const exportHref = showSkipped ? "/calendar/export?skipped=1" : "/calendar/export";
  const chips = filterCalendarChips(rawLessons, showSkipped);

  const prevDate = shiftFocus(focusDate, view, -1);
  const nextDate = shiftFocus(focusDate, view, 1);
  const today = formatISODate(new Date());
  const base = "/student/calendar";
  const title = calendarViewTitle(focusDate, view);

  const href = (path: string) =>
    showSkipped
      ? `${path}${path.includes("?") ? "&" : "?"}skipped=1`
      : path;

  const skippedBase = `${base}?view=${view}&date=${focusDate}`;

  return (
    <StudentShell active="calendar">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Calendar</h1>
        <div className="flex flex-wrap items-center gap-2">
          <CalendarExportButton
            initialToken={feedToken}
            exportHref={exportHref}
          />
          <AddEventButton defaultDate={focusDate} />
          <Link
            href={href(`${base}?view=${view}&date=${today}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Today
          </Link>
          <GoToDate
            pathname={base}
            view={view}
            date={focusDate}
            showSkipped={showSkipped}
          />
          <Link
            href={href(`${base}?view=${view}&date=${prevDate}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Prev
          </Link>
          <Link
            href={href(`${base}?view=${view}&date=${nextDate}`)}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Next
          </Link>
          {VIEW_LINKS.map((item) => (
            <Link
              key={item.key}
              href={href(`${base}?view=${item.key}&date=${focusDate}`)}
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
          hrefOn={`${skippedBase}&skipped=1`}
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
        />
      </div>
    </StudentShell>
  );
}
