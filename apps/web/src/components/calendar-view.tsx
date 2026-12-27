import Link from "next/link";
import { CalendarEventPill } from "@/components/calendar-event-pill";
import { CalendarLessonChip as ActionableLessonChip } from "@/components/calendar-lesson-chip";
import type {
  CalendarEventChip,
  CalendarLessonChip,
} from "@/server/calendar";
import { getCourseColorMeta } from "@/domain/course-options";
import {
  formatISODate,
  monthGridDays,
  parseISODate,
  weekDays,
  type CalendarView as CalendarViewMode,
} from "@/domain/calendar";

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function chipsByDate(
  chips: CalendarLessonChip[],
): Map<string, CalendarLessonChip[]> {
  const map = new Map<string, CalendarLessonChip[]>();
  for (const chip of chips) {
    const list = map.get(chip.dueDate) ?? [];
    list.push(chip);
    map.set(chip.dueDate, list);
  }
  return map;
}

function eventsByDate(
  events: CalendarEventChip[],
): Map<string, CalendarEventChip[]> {
  const map = new Map<string, CalendarEventChip[]>();
  for (const event of events) {
    const list = map.get(event.eventDate) ?? [];
    list.push(event);
    map.set(event.eventDate, list);
  }
  return map;
}

function ChipLink({
  chip,
  enableActions,
}: {
  chip: CalendarLessonChip;
  enableActions?: boolean;
}) {
  if (enableActions) {
    return <ActionableLessonChip chip={chip} />;
  }
  const colorMeta = getCourseColorMeta(chip.courseColor);
  return (
    <Link
      href={chip.href}
      className={`block truncate rounded px-1.5 py-0.5 text-xs font-medium ${colorMeta.chipClass} ${colorMeta.chipLinkHoverClass}`}
    >
      {chip.courseTitle}: {chip.title}
    </Link>
  );
}

type StudentOption = {
  id: string;
  name: string;
};

function EventPill({
  event,
  students,
}: {
  event: CalendarEventChip;
  students?: StudentOption[];
}) {
  return <CalendarEventPill event={event} students={students} />;
}

function DayCell({
  iso,
  todayIso,
  chips,
  events,
  dimmed,
  enableActions,
  students,
  tall,
}: {
  iso: string;
  todayIso: string;
  chips: CalendarLessonChip[];
  events: CalendarEventChip[];
  dimmed?: boolean;
  enableActions?: boolean;
  students?: StudentOption[];
  tall?: boolean;
}) {
  const dayNum = parseISODate(iso).getUTCDate();
  const isToday = iso === todayIso;
  return (
    <div
      className={`border-b border-r border-border p-2.5 transition-colors last:border-r-0 ${
        tall ? "min-h-40" : "min-h-28"
      } ${
        isToday
          ? "bg-accent-soft/45"
          : dimmed
            ? "bg-surface-muted/45 text-muted/60"
            : "bg-surface"
      }`}
    >
      <div className="flex items-center justify-between">
        <span
          className={
            isToday
              ? "inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold tabular-nums text-accent-foreground shadow-xs"
              : "text-xs font-semibold tabular-nums text-foreground/80"
          }
        >
          {dayNum}
        </span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {events.map((event) => (
          <li key={event.id}>
            <EventPill event={event} students={students} />
          </li>
        ))}
        {chips.map((chip) => (
          <li key={chip.id}>
            <ChipLink chip={chip} enableActions={enableActions} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CalendarView({
  view,
  focusDate,
  chips,
  events = [],
  enableLessonActions = false,
  students,
}: {
  view: CalendarViewMode;
  focusDate: string;
  chips: CalendarLessonChip[];
  events?: CalendarEventChip[];
  enableLessonActions?: boolean;
  students?: StudentOption[];
}) {
  const byDate = chipsByDate(chips);
  const evByDate = eventsByDate(events);
  const focus = parseISODate(focusDate);
  const focusMonth = focus.getUTCMonth();
  const todayIso = formatISODate(new Date());

  if (view === "day") {
    const weekday = focus
      .toLocaleString("en-US", { weekday: "long", timeZone: "UTC" })
      .toUpperCase();
    const dayNum = focus.getUTCDate();
    const dayEvents = evByDate.get(focusDate) ?? [];
    const dayChips = byDate.get(focusDate) ?? [];
    return (
      <div className="ui-card overflow-hidden">
        <div className="border-b border-border bg-surface-muted/70 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
          {weekday} {dayNum}
        </div>
        <div className="min-h-48 p-4">
          {dayEvents.length === 0 && dayChips.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              Nothing scheduled for this day.
            </p>
          ) : (
            <ul className="space-y-2">
              {dayEvents.map((event) => (
                <li key={event.id}>
                  <EventPill event={event} students={students} />
                </li>
              ))}
              {dayChips.map((chip) => (
                <li key={chip.id}>
                  <ChipLink chip={chip} enableActions={enableLessonActions} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }

  if (view === "agenda") {
    const dates = [
      ...new Set([...byDate.keys(), ...evByDate.keys()]),
    ].sort();
    return (
      <div className="space-y-3">
        {dates.length === 0 ? (
          <div className="ui-card px-6 py-10 text-center text-sm text-muted">
            No lessons in this range.
          </div>
        ) : (
          dates.map((iso) => (
            <div key={iso} className="ui-card p-4">
              <h3 className="text-sm font-semibold text-foreground">
                {parseISODate(iso).toLocaleString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </h3>
              <ul className="mt-2.5 space-y-1.5">
                {(evByDate.get(iso) ?? []).map((event) => (
                  <li key={event.id}>
                    <EventPill event={event} students={students} />
                  </li>
                ))}
                {(byDate.get(iso) ?? []).map((chip) => (
                  <li key={chip.id}>
                    <ChipLink chip={chip} enableActions={enableLessonActions} />
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    );
  }

  if (view === "week") {
    const days = weekDays(focusDate);
    return (
      <div className="ui-card overflow-hidden">
        <div className="grid grid-cols-7 border-b border-border bg-surface-muted/70">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="border-r border-border px-2.5 py-2 text-[11.5px] font-semibold uppercase tracking-wider text-muted last:border-r-0"
            >
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((iso) => (
            <DayCell
              key={iso}
              iso={iso}
              todayIso={todayIso}
              chips={byDate.get(iso) ?? []}
              events={evByDate.get(iso) ?? []}
              enableActions={enableLessonActions}
              students={students}
              tall
            />
          ))}
        </div>
      </div>
    );
  }

  const days = monthGridDays(focusDate);
  return (
    <div className="ui-card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border bg-surface-muted/70">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="border-r border-border px-2.5 py-2 text-[11.5px] font-semibold uppercase tracking-wider text-muted last:border-r-0"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((iso) => {
          const dimmed = parseISODate(iso).getUTCMonth() !== focusMonth;
          return (
            <DayCell
              key={iso}
              iso={iso}
              todayIso={todayIso}
              chips={byDate.get(iso) ?? []}
              events={evByDate.get(iso) ?? []}
              dimmed={dimmed}
              enableActions={enableLessonActions}
              students={students}
            />
          );
        })}
      </div>
      <p className="sr-only">Month focus {formatISODate(focus)}</p>
    </div>
  );
}
