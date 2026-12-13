"use client";

import { useRouter } from "next/navigation";

type Props = {
  checked: boolean;
  hrefOn: string;
  hrefOff: string;
};

export function ShowSkippedLessonsToggle({
  checked,
  hrefOn,
  hrefOff,
}: Props) {
  const router = useRouter();

  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={() => router.push(checked ? hrefOff : hrefOn)}
        className="size-4 rounded border-black/20 dark:border-white/30"
      />
      Show Skipped Lessons
    </label>
  );
}
