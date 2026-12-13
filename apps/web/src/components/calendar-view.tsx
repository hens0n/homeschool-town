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
  chips,
  events,
  dimmed,
  enableActions,
  students,
}: {
  iso: string;
  chips: CalendarLessonChip[];
  events: CalendarEventChip[];
  dimmed?: boolean;
  enableActions?: boolean;
  students?: StudentOption[];
}) {
  const dayNum = parseISODate(iso).getUTCDate();
  return (
    <div
      className={
        dimmed
          ? "min-h-28 border border-black/5 p-2 text-black/40 dark:border-white/5 dark:text-white/40"
          : "min-h-28 border border-black/10 p-2 dark:border-white/10"
      }
    >
      <div className="text-xs font-medium">{dayNum}</div>
      <ul className="mt-1 space-y-1">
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

  if (view === "day") {
    const weekday = focus
      .toLocaleString("en-US", { weekday: "long", timeZone: "UTC" })
      .toUpperCase();
    const dayNum = focus.getUTCDate();
    return (
      <div>
        <div className="border-b border-black/10 px-2 py-1 text-xs font-medium dark:border-white/10">
          {weekday} {dayNum}
        </div>
        <div className="min-h-40 border border-black/10 p-3 dark:border-white/10">
          <ul className="space-y-2">
            {(evByDate.get(focusDate) ?? []).map((event) => (
              <li key={event.id}>
                <EventPill event={event} students={students} />
              </li>
            ))}
            {(byDate.get(focusDate) ?? []).map((chip) => (
              <li key={chip.id}>
                <ChipLink chip={chip} enableActions={enableLessonActions} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (view === "agenda") {
    const dates = [
      ...new Set([...byDate.keys(), ...evByDate.keys()]),
    ].sort();
    return (
      <div className="space-y-4">
        {dates.length === 0 ? (
          <p className="text-sm text-black/60 dark:text-white/60">
            No lessons in this range.
          </p>
        ) : (
          dates.map((iso) => (
            <div key={iso}>
              <h3 className="text-sm font-medium">
                {parseISODate(iso).toLocaleString("en-US", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </h3>
              <ul className="mt-2 space-y-1">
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
      <div>
        <div className="grid grid-cols-7 gap-0">
          {WEEKDAY_LABELS.map((label) => (
            <div
              key={label}
              className="border-b border-black/10 px-2 py-1 text-xs font-medium dark:border-white/10"
            >
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0">
          {days.map((iso) => (
            <DayCell
              key={iso}
              iso={iso}
              chips={byDate.get(iso) ?? []}
              events={evByDate.get(iso) ?? []}
              enableActions={enableLessonActions}
              students={students}
            />
          ))}
        </div>
      </div>
    );
  }

  const days = monthGridDays(focusDate);
  return (
    <div>
      <div className="grid grid-cols-7 gap-0">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="border-b border-black/10 px-2 py-1 text-xs font-medium dark:border-white/10"
          >
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-0">
        {days.map((iso) => {
          const dimmed = parseISODate(iso).getUTCMonth() !== focusMonth;
          return (
            <DayCell
              key={iso}
              iso={iso}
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
