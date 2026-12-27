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
      className="ui-card p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="ready-to-take-heading"
          className="text-base font-semibold tracking-tight"
        >
          Ready to Take
        </h2>
        <Link
          href="/student/assignments"
          className="rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
        >
          All Available
        </Link>
      </div>

      {available.length === 0 ? (
        <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">
          You have no assessments waiting right now.
        </p>
      ) : (
        <ul className="mt-4 space-y-2 text-sm">
          {available.slice(0, 5).map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-muted/45 px-3.5 py-2.5"
            >
              <div>
                <p className="font-medium text-foreground">{item.title}</p>
                <p className="text-xs text-muted">{item.courseTitle}</p>
              </div>
              <Link
                href={item.href}
                className="ui-btn-primary h-7 px-3 text-xs"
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
