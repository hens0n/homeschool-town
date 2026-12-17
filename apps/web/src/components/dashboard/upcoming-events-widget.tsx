import Link from "next/link";
import { formatShortISODate } from "@/domain/dashboard";
import type { CalendarEventChip } from "@/server/calendar";

export function UpcomingEventsWidget({
  events,
  calendarHref,
}: {
  events: CalendarEventChip[];
  calendarHref: string;
}) {
  return (
    <section
      aria-labelledby="upcoming-events-heading"
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="upcoming-events-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Calendar Events
        </h2>
        <Link
          href={calendarHref}
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Open Calendar
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          No upcoming events in the next 2 weeks.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex items-baseline justify-between gap-3"
            >
              <span className="font-medium">{event.title}</span>
              <span className="shrink-0 text-xs text-black/60 dark:text-white/60">
                {formatShortISODate(event.eventDate)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
