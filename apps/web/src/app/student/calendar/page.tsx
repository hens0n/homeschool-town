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
  const exportHref = showSkipped
    ? "/calendar/export?skipped=1"
    : "/calendar/export";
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
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Calendar
          </h1>
          <p className="mt-0.5 text-sm text-muted">{title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/calendar/weekly?date=${focusDate}`}
            className="ui-btn-secondary text-xs"
          >
            Print Weekly Checklist
          </Link>
          <CalendarExportButton
            initialToken={feedToken}
            exportHref={exportHref}
          />
          <AddEventButton defaultDate={focusDate} />
        </div>
      </div>

      <div className="ui-card mt-5 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-border-strong bg-surface">
            <Link
              href={href(`${base}?view=${view}&date=${prevDate}`)}
              className="border-r border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              Prev
            </Link>
            <Link
              href={href(`${base}?view=${view}&date=${today}`)}
              className="border-r border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              Today
            </Link>
            <Link
              href={href(`${base}?view=${view}&date=${nextDate}`)}
              className="px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              Next
            </Link>
          </div>
          <GoToDate
            pathname={base}
            view={view}
            date={focusDate}
            showSkipped={showSkipped}
          />
          <div className="ml-1 inline-flex items-center rounded-lg border border-border bg-surface-muted/50 px-2.5 py-1.5 text-xs font-medium text-muted">
            <ShowSkippedLessonsToggle
              checked={showSkipped}
              hrefOn={`${skippedBase}&skipped=1`}
              hrefOff={skippedBase}
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Calendar view"
          className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface-muted/80 p-1"
        >
          {VIEW_LINKS.map((item) => (
            <Link
              key={item.key}
              href={href(`${base}?view=${item.key}&date=${focusDate}`)}
              className={
                view === item.key
                  ? "rounded-md bg-surface px-3 py-1 text-xs font-semibold text-foreground shadow-xs"
                  : "rounded-md px-3 py-1 text-xs font-medium text-muted transition-colors hover:text-foreground"
              }
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-4">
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
