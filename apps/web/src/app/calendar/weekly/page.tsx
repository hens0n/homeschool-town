import Link from "next/link";
import { redirect } from "next/navigation";
import { readSession } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PrintButton } from "@/components/print-button";
import { StudentShell } from "@/components/student-shell";
import {
  computeDayWorkload,
  formatDurationMinutes,
  formatISODate,
  parseISODate,
  rangeForView,
  shiftFocus,
  weekDays,
} from "@/domain/calendar";
import { getCourseColorMeta } from "@/domain/course-options";
import { appendStudentParam, parseStudentFilter } from "@/domain/student-filter";
import {
  listCalendarEvents,
  listCalendarEventsForStudent,
  listCalendarLessons,
  listCalendarLessonsForStudent,
} from "@/server/calendar";
import {
  getSessionUser,
  listHouseholdStudents,
  resolveStudentFilter,
} from "@/server/profile";
import { listRoutineTasksForParent } from "@/server/routine";

type SearchParams = Promise<{
  date?: string;
  student?: string;
}>;

function parseFocusDate(raw: string | undefined): string {
  if (raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return formatISODate(new Date());
}

export default async function WeeklyChecklistPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await readSession();
  if (!session) redirect("/auth");

  const params = await searchParams;
  const focusDate = parseFocusDate(params.date);
  const { from, to } = rangeForView(focusDate, "week");
  const allWeekDays = weekDays(focusDate);
  const prevWeek = shiftFocus(focusDate, "week", -1);
  const nextWeek = shiftFocus(focusDate, "week", 1);

  const isParent = session.role === "parent";
  const studentId = isParent
    ? await resolveStudentFilter(
        session.userId,
        parseStudentFilter(params.student),
      )
    : session.userId;

  const [user, students, rawLessons, events, routineTasks] = await Promise.all([
    getSessionUser(session.userId),
    isParent ? listHouseholdStudents(session.userId) : Promise.resolve([]),
    isParent
      ? listCalendarLessons(session.userId, from, to, studentId)
      : listCalendarLessonsForStudent(session.userId, from, to),
    isParent
      ? listCalendarEvents(session.userId, from, to, studentId)
      : listCalendarEventsForStudent(session.userId, from, to),
    isParent
      ? listRoutineTasksForParent(session.userId, studentId, focusDate)
      : Promise.resolve([]),
  ]);

  const activeLessons = rawLessons.filter((l) => !l.skipped);
  const byDate = new Map<string, typeof activeLessons>();
  for (const l of activeLessons) {
    const list = byDate.get(l.dueDate) ?? [];
    list.push(l);
    byDate.set(l.dueDate, list);
  }
  const eventsByDate = new Map<string, typeof events>();
  for (const ev of events) {
    const list = eventsByDate.get(ev.eventDate) ?? [];
    list.push(ev);
    eventsByDate.set(ev.eventDate, list);
  }

  // Always show Mon–Fri, plus Sat/Sun if anything is scheduled on those days.
  const displayDays = allWeekDays.filter((iso, idx) => {
    if (idx < 5) return true;
    return (
      (byDate.get(iso)?.length ?? 0) > 0 ||
      (eventsByDate.get(iso)?.length ?? 0) > 0
    );
  });

  const totalWeekMinutes = activeLessons.reduce(
    (sum, l) => sum + l.estimatedMinutes,
    0,
  );
  const selectedStudentName = isParent
    ? studentId
      ? students.find((s) => s.id === studentId)?.name ?? "Student"
      : "All Students"
    : user?.name ?? "Student";

  const backHref = isParent
    ? appendStudentParam(`/calendar?view=week&date=${focusDate}`, studentId)
    : `/student/calendar?view=week&date=${focusDate}`;
  const weekHref = (d: string) =>
    isParent
      ? appendStudentParam(`/calendar/weekly?date=${d}`, studentId)
      : `/calendar/weekly?date=${d}`;

  const Shell = isParent ? AppShell : StudentShell;

  return (
    <Shell active="calendar">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link href={backHref} className="ui-btn-secondary text-xs">
            ← Back to Calendar
          </Link>
          <div className="inline-flex overflow-hidden rounded-lg border border-border-strong bg-surface">
            <Link
              href={weekHref(prevWeek)}
              className="border-r border-border px-2.5 py-1.5 text-xs font-medium hover:bg-surface-muted"
            >
              Prev Week
            </Link>
            <Link
              href={weekHref(nextWeek)}
              className="px-2.5 py-1.5 text-xs font-medium hover:bg-surface-muted"
            >
              Next Week
            </Link>
          </div>
        </div>
        <PrintButton />
      </div>

      <div id="printTarget" className="mt-5 space-y-5">
        <header className="ui-card p-5 print:border-black/20 print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Weekly Student Assignment Checklist
              </p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
                {selectedStudentName}
              </h1>
              <p className="mt-0.5 text-sm text-muted">
                Week of {from} to {to}
              </p>
            </div>
            <div className="flex gap-4 text-right text-xs">
              <div>
                <div className="text-muted">Lessons</div>
                <div className="text-lg font-semibold tabular-nums text-foreground">
                  {activeLessons.length}
                </div>
              </div>
              <div>
                <div className="text-muted">Est. Study Time</div>
                <div className="text-lg font-semibold tabular-nums text-foreground">
                  {formatDurationMinutes(totalWeekMinutes)}
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="space-y-3">
          {displayDays.map((iso) => {
            const dayLessons = byDate.get(iso) ?? [];
            const dayEvents = eventsByDate.get(iso) ?? [];
            const workload = computeDayWorkload(dayLessons);
            const heading = parseISODate(iso).toLocaleString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            });

            return (
              <section
                key={iso}
                className="ui-card break-inside-avoid p-4 print:border-black/20 print:shadow-none"
              >
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h2 className="text-sm font-semibold text-foreground">
                    {heading}
                  </h2>
                  <span className="text-xs font-medium tabular-nums text-muted">
                    {dayLessons.length}{" "}
                    {dayLessons.length === 1 ? "lesson" : "lessons"}
                    {workload.totalMinutes > 0
                      ? ` · Est. ${workload.label}`
                      : ""}
                  </span>
                </div>

                {dayLessons.length === 0 && dayEvents.length === 0 ? (
                  <p className="py-2.5 text-xs text-muted">
                    No scheduled lessons or events.
                  </p>
                ) : (
                  <ul className="mt-2.5 divide-y divide-border text-sm">
                    {dayEvents.map((ev) => (
                      <li
                        key={ev.id}
                        className="flex items-center gap-3 py-2 text-xs"
                      >
                        <span
                          aria-hidden="true"
                          className="inline-block h-4 w-4 shrink-0 rounded-xs border border-border-strong"
                        />
                        <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase text-accent">
                          Event
                        </span>
                        <span className="font-medium text-foreground">
                          {ev.title}
                        </span>
                      </li>
                    ))}
                    {dayLessons.map((lesson) => {
                      const colorMeta = getCourseColorMeta(lesson.courseColor);
                      return (
                        <li
                          key={lesson.id}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="inline-block h-4 w-4 shrink-0 rounded-xs border border-border-strong"
                            />
                            <span
                              aria-hidden="true"
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorMeta.swatchClass}`}
                            />
                            <span className="truncate font-medium text-foreground">
                              {lesson.courseTitle}:{" "}
                              <span className="font-normal">
                                {lesson.title}
                              </span>
                            </span>
                          </div>
                          <span className="shrink-0 text-xs tabular-nums text-muted">
                            {formatDurationMinutes(lesson.estimatedMinutes)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>

        {routineTasks.length > 0 ? (
          <section className="ui-card break-inside-avoid p-4 print:border-black/20 print:shadow-none">
            <h2 className="border-b border-border pb-2 text-sm font-semibold text-foreground">
              Daily Routine &amp; Habits (Check off each day)
            </h2>
            <div className="mt-2.5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-muted">
                    <th className="py-1.5 font-medium">Task</th>
                    {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                      <th key={d} className="w-12 py-1.5 text-center font-medium">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {routineTasks.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 font-medium text-foreground">
                        {t.title}{" "}
                        <span className="text-muted">({t.category})</span>
                      </td>
                      {[0, 1, 2, 3, 4].map((i) => (
                        <td key={i} className="py-2 text-center">
                          <span
                            aria-hidden="true"
                            className="inline-block h-3.5 w-3.5 rounded-xs border border-border-strong"
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>
    </Shell>
  );
}
