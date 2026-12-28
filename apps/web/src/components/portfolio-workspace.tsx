"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PrintButton } from "@/components/print-button";
import { PORTFOLIO_CATEGORIES } from "@/domain/records";
import {
  createPortfolioSampleAction,
  deletePortfolioSampleAction,
} from "@/server/portfolio-actions";

type Props = {
  todayISO: string;
  students: Array<{ id: string; name: string }>;
  schoolYears: Array<{ id: string; name: string }>;
  courses: Array<{ id: string; title: string }>;
  selectedStudentId: string | null;
  samples: Array<{
    id: string;
    studentName: string;
    courseTitle: string | null;
    schoolYearName: string | null;
    title: string;
    category: string;
    sampleDate: string;
    description: string | null;
    attachmentUrl: string | null;
    attachmentName: string | null;
    hasUploadedFile: boolean;
  }>;
  gradedAssessments: Array<{
    takingId: string;
    studentName: string;
    title: string;
    courseTitle: string;
    completedDate: string | null;
  }>;
  reading: Array<{
    id: string;
    title: string;
    author: string | null;
    pages: number;
    dateFinished: string;
  }>;
  trips: Array<{
    id: string;
    title: string;
    location: string | null;
    tripDate: string;
    hours: number;
  }>;
  activities: Array<{
    id: string;
    activity: string;
    category: string;
    activityDate: string;
    hours: number;
  }>;
};

export function PortfolioWorkspace({
  todayISO,
  students,
  schoolYears,
  courses,
  selectedStudentId,
  samples,
  gradedAssessments,
  reading,
  trips,
  activities,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      const res = await createPortfolioSampleAction(fd);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      form.reset();
      setMessage("Work sample added to portfolio.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <p className="text-sm text-muted">
          Archive essays, projects, photos, or PDFs alongside graded assessments,
          reading logs, trips, and activities.
        </p>
        <PrintButton />
      </div>

      {students.length > 0 ? (
        <form
          onSubmit={handleSubmit}
          className="ui-card space-y-3 p-5 print:hidden"
        >
          <h2 className="text-base font-semibold">Add Work Sample</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              name="studentUserId"
              defaultValue={selectedStudentId ?? students[0]?.id}
              className="ui-input"
              required
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              name="title"
              type="text"
              required
              placeholder="Sample title (e.g., Cell Model Lab)"
              className="ui-input"
            />
            <select name="category" defaultValue="project" className="ui-input">
              {PORTFOLIO_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.charAt(0).toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
            <input
              name="sampleDate"
              type="date"
              defaultValue={todayISO}
              className="ui-input"
              required
            />
            <select name="courseId" defaultValue="" className="ui-input">
              <option value="">No linked course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <select name="schoolYearId" defaultValue="" className="ui-input">
              <option value="">No school year</option>
              {schoolYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              name="attachmentUrl"
              type="url"
              placeholder="Optional external link (https://...)"
              className="ui-input"
            />
            <input
              name="file"
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
              className="ui-input py-1 text-xs"
            />
          </div>
          <textarea
            name="description"
            rows={2}
            placeholder="Reflection, rubric notes, or project summary..."
            className="ui-input w-full"
          />
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-9 px-4 text-sm font-medium"
            >
              {isPending ? "Saving…" : "Save Sample"}
            </button>
            {message ? (
              <span className="text-xs font-medium text-success">{message}</span>
            ) : null}
            {error ? (
              <span role="alert" className="text-xs font-medium text-danger">
                {error}
              </span>
            ) : null}
          </div>
        </form>
      ) : null}

      <div id="printTarget" className="space-y-6">
        <section className="ui-card p-5">
          <h2 className="text-base font-semibold">
            Work Samples ({samples.length})
          </h2>
          {samples.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No custom work samples added yet.
            </p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {samples.map((s) => (
                <article
                  key={s.id}
                  className="rounded-lg border border-border p-4 text-sm break-inside-avoid"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{s.title}</h3>
                      <p className="text-xs text-muted">
                        {s.studentName} · {s.sampleDate} · {s.category}
                        {s.courseTitle ? ` · ${s.courseTitle}` : ""}
                        {s.schoolYearName ? ` · ${s.schoolYearName}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          await deletePortfolioSampleAction(s.id);
                          router.refresh();
                        });
                      }}
                      className="text-xs text-danger hover:underline print:hidden"
                    >
                      Remove
                    </button>
                  </div>
                  {s.description ? (
                    <p className="mt-2 text-xs leading-relaxed text-foreground/80">
                      {s.description}
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    {s.hasUploadedFile ? (
                      <a
                        href={`/portfolio/file/${s.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-accent hover:underline"
                      >
                        Open {s.attachmentName}
                      </a>
                    ) : null}
                    {s.attachmentUrl ? (
                      <a
                        href={s.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-accent hover:underline"
                      >
                        External Link ↗
                      </a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="ui-card p-5 break-inside-avoid">
            <h2 className="text-base font-semibold">
              Graded Assessments ({gradedAssessments.length})
            </h2>
            {gradedAssessments.length === 0 ? (
              <p className="mt-2 text-sm text-muted">None yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border text-sm">
                {gradedAssessments.map((g) => (
                  <li key={g.takingId} className="py-2">
                    <div className="font-medium">{g.title}</div>
                    <div className="text-xs text-muted">
                      {g.studentName} · {g.courseTitle} ·{" "}
                      {g.completedDate ?? "Completed"}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ui-card p-5 break-inside-avoid">
            <h2 className="text-base font-semibold">
              Reading &amp; Activities Summary
            </h2>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-muted">
              Books ({reading.length})
            </p>
            <ul className="mt-1 space-y-1 text-sm">
              {reading.slice(0, 8).map((r) => (
                <li key={r.id}>
                  {r.title}
                  {r.author ? ` — ${r.author}` : ""}{" "}
                  <span className="text-xs text-muted">({r.pages}p)</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">
              Field Trips ({trips.length}) &amp; Activities ({activities.length})
            </p>
            <ul className="mt-1 space-y-1 text-sm">
              {trips.slice(0, 5).map((t) => (
                <li key={t.id}>
                  {t.title}{" "}
                  <span className="text-xs text-muted">
                    ({t.tripDate}, {t.hours}h)
                  </span>
                </li>
              ))}
              {activities.slice(0, 5).map((a) => (
                <li key={a.id}>
                  {a.activity}{" "}
                  <span className="text-xs text-muted">
                    ({a.category}, {a.hours}h)
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
