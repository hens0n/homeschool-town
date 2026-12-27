"use client";

import { useRouter } from "next/navigation";
import { calendarGoToDateHref, type CalendarView } from "@/domain/calendar";

type GoToDateProps = {
  pathname: string;
  view: CalendarView;
  date: string;
  studentId?: string | null;
  showSkipped?: boolean;
};

export function GoToDate({
  pathname,
  view,
  date,
  studentId,
  showSkipped,
}: GoToDateProps) {
  const router = useRouter();

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="sr-only">Go to date</span>
      <input
        type="date"
        aria-label="Go to date"
        value={date}
        onChange={(event) => {
          const href = calendarGoToDateHref({
            pathname,
            view,
            date: event.target.value,
            studentId,
            showSkipped,
          });
          if (href) router.push(href);
        }}
        className="h-8 rounded-lg border border-border-strong bg-surface px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
      />
    </label>
  );
}
