import Link from "next/link";
import { notFound } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PrintButton } from "@/components/print-button";
import { getTranscriptDataForParent } from "@/server/transcript";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

type SearchParams = Promise<{
  student?: string;
  school?: string;
  start?: string;
  end?: string;
}>;

export default async function TranscriptPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = params.student ?? "";
  const schoolName = (params.school ?? "").trim();
  const startDate = params.start ?? "";
  const endDate = params.end ?? "";

  if (
    !studentId ||
    !schoolName ||
    !ISO_DATE.test(startDate) ||
    !ISO_DATE.test(endDate) ||
    startDate > endDate
  ) {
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
              <dd className="font-medium">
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
                    <td className="py-2 pr-4">
                      {course.gradePercent != null
                        ? `${course.gradePercent}%`
                        : "—"}
                    </td>
                    <td className="py-2 pr-4">
                      {course.creditsEarned.toFixed(2)}
                    </td>
                    <td className="py-2">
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
            <span className="font-semibold">
              {data.summary.totalCreditsEarned.toFixed(2)}
            </span>
          </div>
          <div>
            <span className="text-black/60 dark:text-white/60">
              Cumulative GPA:{" "}
            </span>
            <span className="font-semibold">
              {data.summary.cumulativeGpa != null
                ? data.summary.cumulativeGpa.toFixed(2)
                : "—"}
            </span>
          </div>
        </footer>
      </article>
    </AppShell>
  );
}
