import Link from "next/link";
import { notFound } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PrintButton } from "@/components/print-button";
import {
  getSubjectAreaMeta,
  gradeLevelLabel,
  honorsLevelShortLabel,
  isSubjectAreaKey,
} from "@/domain/high-school-planner";
import { isUuid } from "@/domain/uuid";
import {
  getFourYearTranscriptDataForParent,
  getTranscriptDataForParent,
} from "@/server/transcript";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

type SearchParams = Promise<{
  student?: string;
  school?: string;
  start?: string;
  end?: string;
  mode?: string;
}>;

function SignatureBlock() {
  return (
    <section
      aria-label="Official signatures"
      className="mt-10 grid grid-cols-1 gap-8 border-t border-black/10 pt-8 text-xs text-black/60 dark:border-white/15 dark:text-white/60 sm:grid-cols-2"
    >
      <div>
        <div className="h-10 border-b border-black/40 dark:border-white/40" />
        <p className="mt-1.5 font-medium">Parent / Administrator Signature</p>
      </div>
      <div>
        <div className="h-10 border-b border-black/40 dark:border-white/40" />
        <p className="mt-1.5 font-medium">Date Signed</p>
      </div>
    </section>
  );
}

export default async function TranscriptPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = params.student ?? "";
  const schoolName = (params.school ?? "").trim();
  const mode = params.mode === "planner" ? "planner" : "range";

  if (!studentId || !isUuid(studentId) || !schoolName) {
    notFound();
  }

  if (mode === "planner") {
    const data = await getFourYearTranscriptDataForParent(session.userId, {
      studentId,
      schoolName,
    });
    if (!data) notFound();

    return (
      <AppShell active="profile">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-4">
            <Link
              href={`/planner?student=${studentId}`}
              className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Back to Planner
            </Link>
            <Link
              href="/profile"
              className="text-sm font-medium text-muted hover:underline"
            >
              Profile
            </Link>
          </div>
          <PrintButton />
        </div>

        <article
          id="printTarget"
          className="rounded-lg border border-black/15 p-8 dark:border-white/20 print:border-0 print:p-0"
        >
          <header className="border-b border-black/10 pb-4 dark:border-white/15">
            <p className="text-xs font-medium uppercase tracking-wider text-black/50 dark:text-white/50">
              Official 4-Year High School Transcript
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              {data.schoolName}
            </h1>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-black/50 dark:text-white/50">
                  Student
                </dt>
                <dd className="font-medium">{data.studentName}</dd>
              </div>
              <div>
                <dt className="text-xs text-black/50 dark:text-white/50">
                  Track / Diploma
                </dt>
                <dd className="font-medium">{data.trackName}</dd>
              </div>
              <div>
                <dt className="text-xs text-black/50 dark:text-white/50">
                  Graduation Year
                </dt>
                <dd className="font-medium">
                  {data.graduationYear ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-black/50 dark:text-white/50">
                  GPA (UW / W)
                </dt>
                <dd className="font-medium tabular-nums">
                  {data.summary.cumulativeUnweightedGpa != null
                    ? data.summary.cumulativeUnweightedGpa.toFixed(2)
                    : "—"}{" "}
                  /{" "}
                  {data.summary.cumulativeWeightedGpa != null
                    ? data.summary.cumulativeWeightedGpa.toFixed(2)
                    : "—"}
                </dd>
              </div>
            </dl>
          </header>

          {data.summary.sections.length === 0 ? (
            <p className="mt-6 text-sm text-black/60 dark:text-white/60">
              No planned courses found for this student. Add courses in the High
              School Planner to build a 4-year transcript.
            </p>
          ) : (
            <div className="mt-6 space-y-6">
              {data.summary.sections.map((section) => (
                <section key={section.gradeLevel} className="break-inside-avoid">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/10 pb-1.5 dark:border-white/15">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-black/70 dark:text-white/70">
                      {gradeLevelLabel(section.gradeLevel)}
                    </h2>
                    <div className="flex flex-wrap gap-4 text-xs text-black/60 dark:text-white/60">
                      <span>
                        Credits: {section.creditsEarned.toFixed(2)} earned /{" "}
                        {section.creditsPlanned.toFixed(2)} planned
                      </span>
                      <span className="tabular-nums">
                        UW GPA:{" "}
                        {section.unweightedGpa != null
                          ? section.unweightedGpa.toFixed(2)
                          : "—"}
                      </span>
                      <span className="tabular-nums">
                        W GPA:{" "}
                        {section.weightedGpa != null
                          ? section.weightedGpa.toFixed(2)
                          : "—"}
                      </span>
                    </div>
                  </div>
                  <table className="mt-2 w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                        <th className="py-1.5 pr-4 font-medium">Course</th>
                        <th className="py-1.5 pr-4 font-medium">Subject</th>
                        <th className="py-1.5 pr-4 font-medium">Level</th>
                        <th className="py-1.5 pr-4 font-medium">Grade</th>
                        <th className="py-1.5 pr-4 font-medium">Credits</th>
                        <th className="py-1.5 font-medium">GPA (UW/W)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {section.courses.map((course) => {
                        const subjectMeta = isSubjectAreaKey(course.subjectArea)
                          ? getSubjectAreaMeta(course.subjectArea)
                          : null;
                        const levelLabel =
                          honorsLevelShortLabel(course.honorsLevel) ?? "Std";
                        return (
                          <tr
                            key={course.id}
                            className="border-b border-black/5 dark:border-white/10"
                          >
                            <td className="py-1.5 pr-4 font-medium">
                              {course.title}
                            </td>
                            <td className="py-1.5 pr-4 text-xs text-black/60 dark:text-white/60">
                              {subjectMeta?.shortLabel ?? course.subjectArea}
                            </td>
                            <td className="py-1.5 pr-4 text-xs">
                              {levelLabel}
                            </td>
                            <td className="py-1.5 pr-4 tabular-nums">
                              {course.letter
                                ? `${course.letter} (${course.gradePercent}%)`
                                : course.status === "completed"
                                  ? "Complete"
                                  : course.status === "in_progress"
                                    ? "IP"
                                    : "Planned"}
                            </td>
                            <td className="py-1.5 pr-4 tabular-nums">
                              {course.creditsEarned.toFixed(2)}
                            </td>
                            <td className="py-1.5 tabular-nums">
                              {course.unweightedPoints != null &&
                              course.weightedPoints != null
                                ? `${course.unweightedPoints.toFixed(1)} / ${course.weightedPoints.toFixed(1)}`
                                : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              ))}
            </div>
          )}

          <footer className="mt-6 flex flex-wrap gap-8 border-t border-black/10 pt-4 text-sm dark:border-white/15">
            <div>
              <span className="text-black/60 dark:text-white/60">
                Total Credits Earned:{" "}
              </span>
              <span className="font-semibold tabular-nums">
                {data.summary.totalCreditsEarned.toFixed(2)}
              </span>
              <span className="ml-1 text-xs text-black/50 dark:text-white/50">
                ({data.summary.totalCreditsPlanned.toFixed(2)} planned)
              </span>
            </div>
            <div>
              <span className="text-black/60 dark:text-white/60">
                Cumulative Unweighted GPA:{" "}
              </span>
              <span className="font-semibold tabular-nums">
                {data.summary.cumulativeUnweightedGpa != null
                  ? data.summary.cumulativeUnweightedGpa.toFixed(2)
                  : "—"}
              </span>
            </div>
            <div>
              <span className="text-black/60 dark:text-white/60">
                Cumulative Weighted GPA:{" "}
              </span>
              <span className="font-semibold tabular-nums">
                {data.summary.cumulativeWeightedGpa != null
                  ? data.summary.cumulativeWeightedGpa.toFixed(2)
                  : "—"}
              </span>
            </div>
          </footer>

          {data.activities.length > 0 ? (
            <section className="mt-6 border-t border-black/10 pt-4 text-sm dark:border-white/15 break-inside-avoid">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-black/70 dark:text-white/70">
                  Extracurriculars &amp; Community Service
                </h2>
                <span className="text-xs text-black/60 dark:text-white/60">
                  Total Volunteer Hours: {data.volunteerHours.toFixed(1)}h
                </span>
              </div>
              <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
                {data.activities.map((a) => (
                  <li key={a.id}>
                    <span className="font-medium">{a.activity}</span>{" "}
                    <span className="text-black/60 dark:text-white/60">
                      ({a.category} · {a.hours}h)
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <SignatureBlock />
        </article>
      </AppShell>
    );
  }

  const startDate = params.start ?? "";
  const endDate = params.end ?? "";

  if (!ISO_DATE.test(startDate) || !ISO_DATE.test(endDate) || startDate > endDate) {
    notFound();
  }

  const data = await getTranscriptDataForParent(session.userId, {
    studentId,
    schoolName,
    startDate,
    endDate,
  });

  if (!data) notFound();

  return (
    <AppShell active="profile">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/profile"
          className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          Back to Profile
        </Link>
        <PrintButton />
      </div>

      <article
        id="printTarget"
        className="rounded-lg border border-black/15 p-8 dark:border-white/20 print:border-0 print:p-0"
      >
        <header className="border-b border-black/10 pb-4 dark:border-white/15">
          <p className="text-xs font-medium uppercase tracking-wider text-black/50 dark:text-white/50">
            Official Academic Transcript
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {data.schoolName}
          </h1>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-black/50 dark:text-white/50">
                Student
              </dt>
              <dd className="font-medium">{data.studentName}</dd>
            </div>
            <div>
              <dt className="text-xs text-black/50 dark:text-white/50">
                Period
              </dt>
              <dd className="font-medium">
                {data.startDate} – {data.endDate}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-black/50 dark:text-white/50">
                Cumulative GPA
              </dt>
              <dd className="font-medium tabular-nums">
                {data.summary.cumulativeGpa != null
                  ? data.summary.cumulativeGpa.toFixed(2)
                  : "—"}
              </dd>
            </div>
          </dl>
        </header>

        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-black/60 dark:text-white/60">
            Courses
          </h2>
          {data.summary.courses.length === 0 ? (
            <p className="mt-3 text-sm text-black/60 dark:text-white/60">
              No courses assigned to this student.
            </p>
          ) : (
            <table className="mt-3 w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/10 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                  <th className="py-2 pr-4 font-medium">Course</th>
                  <th className="py-2 pr-4 font-medium">Grade</th>
                  <th className="py-2 pr-4 font-medium">Percent</th>
                  <th className="py-2 pr-4 font-medium">Credits Earned</th>
                  <th className="py-2 font-medium">GPA</th>
                </tr>
              </thead>
              <tbody>
                {data.summary.courses.map((course) => (
                  <tr
                    key={course.id}
                    className="border-b border-black/5 dark:border-white/10"
                  >
                    <td className="py-2 pr-4 font-medium">{course.title}</td>
                    <td className="py-2 pr-4">{course.letter ?? "—"}</td>
                    <td className="py-2 pr-4 tabular-nums">
                      {course.gradePercent != null
                        ? `${course.gradePercent}%`
                        : "—"}
                    </td>
                    <td className="py-2 pr-4 tabular-nums">
                      {course.creditsEarned.toFixed(2)}
                    </td>
                    <td className="py-2 tabular-nums">
                      {course.gpaPoints != null
                        ? course.gpaPoints.toFixed(2)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <footer className="mt-6 flex flex-wrap gap-8 border-t border-black/10 pt-4 text-sm dark:border-white/15">
          <div>
            <span className="text-black/60 dark:text-white/60">
              Total Credits Earned:{" "}
            </span>
            <span className="font-semibold tabular-nums">
              {data.summary.totalCreditsEarned.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-black/60 dark:text-white/60">
              Cumulative GPA:{" "}
            </span>
            <span className="font-semibold tabular-nums">
              {data.summary.cumulativeGpa != null
                ? data.summary.cumulativeGpa.toFixed(2)
                : "—"}
            </span>
          </div>
        </footer>

        <SignatureBlock />
      </article>
    </AppShell>
  );
}
