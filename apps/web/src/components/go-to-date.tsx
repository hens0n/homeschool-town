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
        className="rounded-md border border-black/15 px-2 py-1.5 text-sm dark:border-white/20 dark:bg-transparent"
      />
    </label>
  );
}
