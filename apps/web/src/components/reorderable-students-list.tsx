"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { HouseholdStudent } from "@/server/profile";
import { reorderStudentsAction } from "@/server/profile-actions";

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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
    next.splice(target, 0, moved);
    startTransition(async () => {
      await reorderStudentsAction(next.map((s) => s.id));
      router.refresh();
    });
  }

  return (
    <ul className="mt-3.5 divide-y divide-border overflow-hidden rounded-lg border border-border text-sm">
      {students.map((student, index) => (
        <li
          key={student.id}
          className="flex flex-wrap items-center justify-between gap-3 bg-surface-muted/35 px-3.5 py-2.5 transition-colors hover:bg-surface-muted/60"
        >
          <Link
            href={`/profile/student/${student.id}`}
            className="inline-flex items-center gap-2.5 font-medium text-foreground hover:text-accent hover:underline"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent"
            >
              {getInitials(student.name)}
            </span>
            <span>{student.name}</span>
          </Link>
          {students.length > 1 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={`Move ${student.name} up`}
                disabled={isPending || index === 0}
                onClick={() => move(index, -1)}
                className="ui-btn-secondary h-7 px-2 text-xs"
              >
                Move Up
              </button>
              <button
                type="button"
                aria-label={`Move ${student.name} down`}
                disabled={isPending || index === students.length - 1}
                onClick={() => move(index, 1)}
                className="ui-btn-secondary h-7 px-2 text-xs"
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
