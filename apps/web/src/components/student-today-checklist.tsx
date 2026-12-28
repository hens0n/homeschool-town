"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toggleRoutineTaskAction } from "@/server/routine-actions";

type Props = {
  todayISO: string;
  tasks: Array<{
    id: string;
    title: string;
    category: string;
    recurrence: string;
    completed: boolean;
  }>;
  lessons: Array<{
    id: string;
    title: string;
    courseTitle: string;
    href: string;
  }>;
  readingMinutesToday: number;
};

export function StudentTodayChecklist({
  todayISO,
  tasks,
  lessons,
  readingMinutesToday,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const doneCount = tasks.filter((t) => t.completed).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Today&apos;s Lessons
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {lessons.length}
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Routine Checkoffs
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {doneCount} / {tasks.length}
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Reading Today
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {readingMinutesToday}m
          </div>
        </div>
      </div>

      <section className="ui-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Scheduled Lessons</h2>
          <Link
            href="/student/calendar"
            className="text-xs font-medium text-accent hover:underline"
          >
            Full Calendar
          </Link>
        </div>
        {lessons.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No lessons scheduled for {todayISO}.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <div className="font-medium">{lesson.title}</div>
                  <div className="text-xs text-muted">{lesson.courseTitle}</div>
                </div>
                <Link
                  href={lesson.href}
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Open →
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ui-card p-5">
        <h2 className="text-base font-semibold">Chores &amp; Daily Routine</h2>
        {tasks.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            No routine tasks assigned for today.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {tasks.map((task) => (
              <li key={task.id} className="py-2.5 text-sm">
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    disabled={isPending}
                    onChange={(e) => {
                      startTransition(async () => {
                        await toggleRoutineTaskAction({
                          taskId: task.id,
                          completed: e.target.checked,
                          date: todayISO,
                        });
                        router.refresh();
                      });
                    }}
                  />
                  <span
                    className={
                      task.completed ? "line-through text-muted" : "font-medium"
                    }
                  >
                    {task.title}
                  </span>
                  <span className="ml-auto rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                    {task.category}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/logs"
          className="ui-btn-secondary px-3.5 py-2 text-xs font-medium"
        >
          Log Reading / Activities →
        </Link>
        <Link
          href="/student/assignments"
          className="ui-btn-secondary px-3.5 py-2 text-xs font-medium"
        >
          View Assessments →
        </Link>
      </div>
    </div>
  );
}
