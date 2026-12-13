"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { HouseholdStudent } from "@/server/profile";
import { reorderStudentsAction } from "@/server/profile-actions";

export function ReorderableStudentsList({
  students,
}: {
  students: HouseholdStudent[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= students.length) return;
    const next = [...students];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);
    startTransition(async () => {
      await reorderStudentsAction(next.map((s) => s.id));
      router.refresh();
    });
  }

  return (
    <ul className="mt-3 divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
      {students.map((student, index) => (
        <li
          key={student.id}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
        >
          <Link
            href={`/profile/student/${student.id}`}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            {student.name}
          </Link>
          {students.length > 1 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Move ${student.name} up`}
                disabled={isPending || index === 0}
                onClick={() => move(index, -1)}
                className="rounded border border-black/15 px-2 py-0.5 text-xs hover:bg-black/5 disabled:opacity-40 dark:border-white/20"
              >
                Move Up
              </button>
              <button
                type="button"
                aria-label={`Move ${student.name} down`}
                disabled={isPending || index === students.length - 1}
                onClick={() => move(index, 1)}
                className="rounded border border-black/15 px-2 py-0.5 text-xs hover:bg-black/5 disabled:opacity-40 dark:border-white/20"
              >
                Move Down
              </button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
