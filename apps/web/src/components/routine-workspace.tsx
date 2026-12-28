"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ROUTINE_CATEGORIES,
  ROUTINE_RECURRENCES,
  type RoutineCategory,
  type RoutineRecurrence,
} from "@/domain/records";
import type { HouseholdStudent } from "@/server/profile";
import type { RoutineTaskDto } from "@/server/routine";
import {
  createRoutineTaskAction,
  deleteRoutineTaskAction,
  toggleRoutineTaskAction,
} from "@/server/routine-actions";

export function RoutineWorkspace({
  students,
  selectedStudentId,
  tasks,
  todayISO,
}: {
  students: HouseholdStudent[];
  selectedStudentId: string | null;
  tasks: RoutineTaskDto[];
  todayISO: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [studentUserId, setStudentUserId] = useState(
    selectedStudentId ?? students[0]?.id ?? "",
  );
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<RoutineCategory>("chore");
  const [recurrence, setRecurrence] = useState<RoutineRecurrence>("daily");
  const [dueDate, setDueDate] = useState(todayISO);
  const [error, setError] = useState<string | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createRoutineTaskAction({
        studentUserId,
        title,
        category,
        recurrence,
        dueDate: recurrence === "once" ? dueDate : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTitle("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {students.length > 0 ? (
        <form onSubmit={handleAdd} className="ui-card space-y-3 p-5">
          <h2 className="text-base font-semibold">Add Daily Routine Task</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="block text-xs font-medium">
              <span className="text-muted">Student</span>
              <select
                value={studentUserId}
                onChange={(e) => setStudentUserId(e.target.value)}
                className="ui-input mt-1 w-full"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium sm:col-span-2">
              <span className="text-muted">Task Title</span>
              <input
                type="text"
                required
                placeholder="e.g., 20 min quiet reading, Make bed, Practice piano"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="ui-input mt-1 w-full"
              />
            </label>
            <label className="block text-xs font-medium">
              <span className="text-muted">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RoutineCategory)}
                className="ui-input mt-1 w-full"
              >
                {ROUTINE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block text-xs font-medium">
              <span className="text-muted">Repeats</span>
              <select
                value={recurrence}
                onChange={(e) =>
                  setRecurrence(e.target.value as RoutineRecurrence)
                }
                className="ui-input mt-1"
              >
                {ROUTINE_RECURRENCES.map((r) => (
                  <option key={r} value={r}>
                    {r === "once"
                      ? "One-time"
                      : r.charAt(0).toUpperCase() + r.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            {recurrence === "once" ? (
              <label className="block text-xs font-medium">
                <span className="text-muted">Date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="ui-input mt-1"
                />
              </label>
            ) : null}
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary ml-auto h-9 px-4 text-sm font-medium disabled:opacity-50"
            >
              Add Task
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          ) : null}
        </form>
      ) : null}

      <div className="ui-card divide-y divide-border">
        {tasks.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">
            No routine tasks configured yet. Tasks appear on each student&apos;s
            Today checklist.
          </p>
        ) : (
          tasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={task.completedToday}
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
                    task.completedToday
                      ? "line-through text-muted"
                      : "font-medium"
                  }
                >
                  {task.title}
                </span>
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                  {task.studentName}
                </span>
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                  {task.category} · {task.recurrence}
                </span>
              </label>
              <button
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    await deleteRoutineTaskAction(task.id);
                    router.refresh();
                  });
                }}
                className="text-xs text-danger hover:underline"
              >
                Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
