"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarEventPill } from "@/components/calendar-event-pill";
import { CalendarLessonChip as ActionableLessonChip } from "@/components/calendar-lesson-chip";
import type {
  CalendarEventChip,
  CalendarLessonChip,
} from "@/server/calendar";
import { dragRescheduleLessonAction } from "@/server/calendar-actions";
import { getCourseColorMeta } from "@/domain/course-options";
import {
  computeDayWorkload,
  formatDurationMinutes,
  formatISODate,
  monthGridDays,
  parseISODate,
  weekDays,
  type CalendarView as CalendarViewMode,
  type DayWorkloadSummary,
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

function WorkloadMeter({
  workload,
  compact = false,
}: {
  workload: DayWorkloadSummary;
  compact?: boolean;
}) {
  if (workload.totalMinutes === 0) return null;

  const textTone =
    workload.level === "heavy"
      ? "text-warning"
      : workload.level === "balanced"
        ? "text-success"
        : "text-muted";
  const barTone =
    workload.level === "heavy"
      ? "bg-warning"
      : workload.level === "balanced"
        ? "bg-success"
        : "bg-accent";
  const statusLabel =
    workload.level === "heavy"
      ? "Heavy"
      : workload.level === "balanced"
        ? "Balanced"
        : "Light";

  if (compact) {
    return (
      <span
        title={`Estimated workload: ${workload.label} (${statusLabel})`}
        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
          workload.level === "heavy"
            ? "bg-warning-soft text-warning"
            : "bg-surface-muted text-muted"
        }`}
      >
        {workload.label}
      </span>
    );
  }

  return (
    <div
      className="mt-1.5 space-y-1"
      title={`Estimated daily workload: ${workload.label} (${statusLabel})`}
    >
      <div className="flex items-center justify-between text-[10.5px] font-semibold tabular-nums">
        <span className={textTone}>{workload.label}</span>
        <span className={textTone}>{statusLabel}</span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-surface-muted">
        <div
          className={`h-full rounded-full ${barTone}`}
          style={{ width: `${workload.percent}%` }}
        />
      </div>
    </div>
  );
}

function ChipLink({
  chip,
  enableActions,
  onDragStartChip,
  onDragEndChip,
}: {
  chip: CalendarLessonChip;
  enableActions?: boolean;
  onDragStartChip?: (chip: CalendarLessonChip) => void;
  onDragEndChip?: () => void;
}) {
  if (enableActions) {
    return (
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", chip.id);
          e.dataTransfer.effectAllowed = "move";
          onDragStartChip?.(chip);
        }}
        onDragEnd={() => onDragEndChip?.()}
        title={`Drag to reschedule · Est. ${formatDurationMinutes(chip.estimatedMinutes)}`}
        className="cursor-grab active:cursor-grabbing"
      >
        <ActionableLessonChip chip={chip} />
      </div>
    );
  }
  const colorMeta = getCourseColorMeta(chip.courseColor);
  return (
    <Link
      href={chip.href}
      title={`Est. ${formatDurationMinutes(chip.estimatedMinutes)}`}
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
  isDropTarget,
  draggingChip,
  cascadeCourse,
  onDragStartChip,
  onDragEndChip,
  onDragEnterDate,
  onDropDate,
}: {
  iso: string;
  todayIso: string;
  chips: CalendarLessonChip[];
  events: CalendarEventChip[];
  dimmed?: boolean;
  enableActions?: boolean;
  students?: StudentOption[];
  tall?: boolean;
  isDropTarget?: boolean;
  draggingChip?: CalendarLessonChip | null;
  cascadeCourse?: boolean;
  onDragStartChip?: (chip: CalendarLessonChip) => void;
  onDragEndChip?: () => void;
  onDragEnterDate?: (iso: string) => void;
  onDropDate?: (iso: string) => void;
}) {
  const dayNum = parseISODate(iso).getUTCDate();
  const isToday = iso === todayIso;
  const workload = computeDayWorkload(chips);

  return (
    <div
      data-calendar-date={iso}
      onDragOver={(e) => {
        if (!enableActions || !draggingChip) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        onDragEnterDate?.(iso);
      }}
      onDrop={(e) => {
        if (!enableActions || !draggingChip) return;
        e.preventDefault();
        onDropDate?.(iso);
      }}
      className={`border-b border-r border-border p-2.5 transition-colors last:border-r-0 ${
        tall ? "min-h-44" : "min-h-28"
      } ${
        isDropTarget
          ? "bg-accent-soft/70 ring-2 ring-inset ring-accent"
          : isToday
            ? "bg-accent-soft/45"
            : dimmed
              ? "bg-surface-muted/45 text-muted/60"
              : "bg-surface"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={
            isToday
              ? "inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold tabular-nums text-accent-foreground shadow-xs"
              : "text-xs font-semibold tabular-nums text-foreground/80"
          }
        >
          {dayNum}
        </span>
        {!tall ? <WorkloadMeter workload={workload} compact /> : null}
      </div>
      {tall ? <WorkloadMeter workload={workload} /> : null}
      <ul className="mt-2 space-y-1">
        {events.map((event) => (
          <li key={event.id}>
            <EventPill event={event} students={students} />
          </li>
        ))}
        {chips.map((chip) => (
          <li key={chip.id}>
            <ChipLink
              chip={chip}
              enableActions={enableActions}
              onDragStartChip={onDragStartChip}
              onDragEndChip={onDragEndChip}
            />
          </li>
        ))}
      </ul>
      {isDropTarget && draggingChip && draggingChip.dueDate !== iso ? (
        <div className="mt-2 rounded-md border border-dashed border-accent bg-surface/80 px-2 py-1.5 text-center text-[10.5px] font-semibold text-accent">
          Drop {draggingChip.courseTitle} here
          {cascadeCourse ? " (shifts following lessons)" : ""}
        </div>
      ) : null}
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
  const router = useRouter();
  const [cascadeCourse, setCascadeCourse] = useState(true);
  const [draggingChip, setDraggingChip] = useState<CalendarLessonChip | null>(
    null,
  );
  const [dropTargetIso, setDropTargetIso] = useState<string | null>(null);
  const [dragMessage, setDragMessage] = useState<string | null>(null);
  const [dragError, setDragError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const byDate = chipsByDate(chips);
  const evByDate = eventsByDate(events);
  const focus = parseISODate(focusDate);
  const focusMonth = focus.getUTCMonth();
  const todayIso = formatISODate(new Date());

  function handleDropDate(targetDate: string) {
    const dragged = draggingChip;
    setDraggingChip(null);
    setDropTargetIso(null);
    if (!dragged || dragged.dueDate === targetDate) return;

    setDragError(null);
    setDragMessage(null);
    startTransition(async () => {
      try {
        const res = await dragRescheduleLessonAction({
          lessonId: dragged.id,
          targetDate,
          cascadeCourse,
        });
        setDragMessage(
          res.updatedCount > 1
            ? `Moved ${dragged.courseTitle}: ${dragged.title} to ${res.dueDate} and shifted ${res.updatedCount - 1} following lesson${res.updatedCount - 1 === 1 ? "" : "s"}.`
            : `Moved ${dragged.courseTitle}: ${dragged.title} to ${res.dueDate}.`,
        );
        router.refresh();
      } catch (err) {
        setDragError(
          err instanceof Error ? err.message : "Could not reschedule lesson",
        );
      }
    });
  }

  const interactiveBanner =
    enableLessonActions && (view === "week" || view === "month") ? (
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-foreground">
            <input
              type="checkbox"
              checked={cascadeCourse}
              onChange={(e) => setCascadeCourse(e.target.checked)}
              className="rounded border-border-strong"
            />
            <span>Auto-cascade following course lessons on drag</span>
          </label>
          <span className="hidden text-muted sm:inline">
            · Drag any lesson chip onto another day to reschedule (Undo supported)
          </span>
        </div>
        {isPending ? (
          <span className="font-medium text-accent">Rescheduling…</span>
        ) : dragMessage ? (
          <span role="status" className="font-medium text-success">
            {dragMessage}
          </span>
        ) : dragError ? (
          <span role="alert" className="font-medium text-danger">
            {dragError}
          </span>
        ) : null}
      </div>
    ) : null;

  if (view === "day") {
    const weekday = focus
      .toLocaleString("en-US", { weekday: "long", timeZone: "UTC" })
      .toUpperCase();
    const dayNum = focus.getUTCDate();
    const dayEvents = evByDate.get(focusDate) ?? [];
    const dayChips = byDate.get(focusDate) ?? [];
    const workload = computeDayWorkload(dayChips);
    return (
      <div className="ui-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/70 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
          <span>
            {weekday} {dayNum}
          </span>
          {workload.totalMinutes > 0 ? (
            <span className="normal-case tracking-normal">
              Est. workload: {workload.label}
            </span>
          ) : null}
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
    const dates = [...new Set([...byDate.keys(), ...evByDate.keys()])].sort();
    return (
      <div className="space-y-3">
        {dates.length === 0 ? (
          <div className="ui-card px-6 py-10 text-center text-sm text-muted">
            No lessons in this range.
          </div>
        ) : (
          dates.map((iso) => {
            const dayChips = byDate.get(iso) ?? [];
            const workload = computeDayWorkload(dayChips);
            return (
              <div key={iso} className="ui-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {parseISODate(iso).toLocaleString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </h3>
                  <WorkloadMeter workload={workload} compact />
                </div>
                <ul className="mt-2.5 space-y-1.5">
                  {(evByDate.get(iso) ?? []).map((event) => (
                    <li key={event.id}>
                      <EventPill event={event} students={students} />
                    </li>
                  ))}
                  {dayChips.map((chip) => (
                    <li key={chip.id}>
                      <ChipLink
                        chip={chip}
                        enableActions={enableLessonActions}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })
        )}
      </div>
    );
  }

  if (view === "week") {
    const days = weekDays(focusDate);
    return (
      <div>
        {interactiveBanner}
        <div className="ui-card overflow-x-auto">
          <div className="min-w-[680px]">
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
                  isDropTarget={dropTargetIso === iso}
                  draggingChip={draggingChip}
                  cascadeCourse={cascadeCourse}
                  onDragStartChip={setDraggingChip}
                  onDragEndChip={() => {
                    setDraggingChip(null);
                    setDropTargetIso(null);
                  }}
                  onDragEnterDate={setDropTargetIso}
                  onDropDate={handleDropDate}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const days = monthGridDays(focusDate);
  return (
    <div>
      {interactiveBanner}
      <div className="ui-card overflow-x-auto">
        <div className="min-w-[680px]">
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
                  isDropTarget={dropTargetIso === iso}
                  draggingChip={draggingChip}
                  cascadeCourse={cascadeCourse}
                  onDragStartChip={setDraggingChip}
                  onDragEndChip={() => {
                    setDraggingChip(null);
                    setDropTargetIso(null);
                  }}
                  onDragEnterDate={setDropTargetIso}
                  onDropDate={handleDropDate}
                />
              );
            })}
          </div>
        </div>
        <p className="sr-only">Month focus {formatISODate(focus)}</p>
      </div>
    </div>
  );
}
