"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import type { HouseholdStudent } from "@/server/profile";

export function StudentFilterSelect({
  students,
}: {
  students: HouseholdStudent[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("student") ?? "";

  return (
    <label className="flex items-center text-sm">
      <span className="sr-only">Student filter</span>
      <select
        aria-label="Student filter"
        className="h-8 max-w-[118px] rounded-lg border border-border-strong bg-surface px-2 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-muted"
        value={current}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          const next = event.target.value;
          if (!next) params.delete("student");
          else params.set("student", next);
          const query = params.toString();
          router.push(query ? `${pathname}?${query}` : pathname);
        }}
      >
        <option value="">All Students</option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
    </label>
  );
}
