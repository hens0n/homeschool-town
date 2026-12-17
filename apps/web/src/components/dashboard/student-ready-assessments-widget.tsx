import Link from "next/link";
import type { StudentAvailableItem } from "@/server/student-assignments";

export function StudentReadyAssessmentsWidget({
  available,
}: {
  available: StudentAvailableItem[];
}) {
  return (
    <section
      aria-labelledby="ready-to-take-heading"
      className="rounded-lg border border-black/10 p-4 dark:border-white/15"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="ready-to-take-heading"
          className="text-lg font-semibold tracking-tight"
        >
          Ready to Take
        </h2>
        <Link
          href="/student/assignments"
          className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          All Available
        </Link>
      </div>

      {available.length === 0 ? (
        <p className="mt-3 text-sm text-black/60 dark:text-white/60">
          You have no assessments waiting right now.
        </p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {available.slice(0, 5).map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-black/[0.03] px-3 py-2 dark:bg-white/[0.04]"
            >
              <div>
                <p className="font-medium text-foreground">{item.title}</p>
                <p className="text-xs text-black/60 dark:text-white/60">
                  {item.courseTitle}
                </p>
              </div>
              <Link
                href={item.href}
                className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:opacity-90"
              >
                Start
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
