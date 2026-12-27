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
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="upcoming-events-heading"
          className="text-base font-semibold tracking-tight"
        >
          Calendar Events
        </h2>
        <Link
          href={calendarHref}
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          Open Calendar
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          No upcoming events in the next 2 weeks.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border text-sm">
          {events.map((event) => (
            <li
              key={event.id}
              className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
            >
              <span className="font-medium text-foreground">{event.title}</span>
              <span className="shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted">
                {formatShortISODate(event.eventDate)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
