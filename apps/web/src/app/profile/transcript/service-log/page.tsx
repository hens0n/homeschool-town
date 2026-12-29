import Link from "next/link";
import { notFound } from "next/navigation";
import { requireParent } from "@/auth/session";
import { AppShell } from "@/components/app-shell";
import { PrintButton } from "@/components/print-button";
import { plannerTranscriptHref } from "@/domain/transcript";
import { isUuid } from "@/domain/uuid";
import { getServiceVerificationLogDataForParent } from "@/server/transcript";

type SearchParams = Promise<{
  student?: string;
  school?: string;
}>;

export default async function ServiceVerificationLogPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await requireParent();
  const params = await searchParams;
  const studentId = params.student ?? "";
  const schoolName = (params.school ?? "").trim() || "Homeschool Academy";

  if (!studentId || !isUuid(studentId)) {
    notFound();
  }

  const data = await getServiceVerificationLogDataForParent(session.userId, {
    studentId,
    schoolName,
  });
  if (!data) notFound();

  const transcriptUrl = plannerTranscriptHref({ studentId, schoolName });

  return (
    <AppShell active="profile">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <Link
            href={`/logs?student=${studentId}&tab=activities`}
            className="font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Back to Activity Log
          </Link>
          {transcriptUrl ? (
            <Link
              href={transcriptUrl}
              className="font-medium text-muted hover:underline"
            >
              4-Year Transcript
            </Link>
          ) : null}
          <a
            href={`/logs/service-export?student=${studentId}&scope=volunteer`}
            className="font-medium text-muted hover:underline"
          >
            Export CSV
          </a>
        </div>
        <PrintButton />
      </div>

      <article
        id="printTarget"
        className="rounded-lg border border-black/15 p-8 dark:border-white/20 print:border-0 print:p-0"
      >
        <header className="border-b border-black/10 pb-4 dark:border-white/15">
          <p className="text-xs font-medium uppercase tracking-wider text-black/50 dark:text-white/50">
            Official Community Service Verification Log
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
                Class / Grad Year
              </dt>
              <dd className="font-medium">{data.graduationYear ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-black/50 dark:text-white/50">
                Total Hours Logged
              </dt>
              <dd className="font-medium tabular-nums">
                {data.sessions
                  .reduce((sum, s) => sum + s.hours, 0)
                  .toFixed(1)}h
                {data.serviceProgress.targetHours != null
                  ? ` / ${data.serviceProgress.targetHours.toFixed(1)}h`
                  : ""}
              </dd>
              {data.sessions.some((s) => !s.includeOnTranscript) ? (
                <dd className="text-[11px] text-black/55 dark:text-white/55 tabular-nums">
                  {data.serviceProgress.loggedHours.toFixed(1)}h on transcript
                </dd>
              ) : null}
            </div>
            <div>
              <dt className="text-xs text-black/50 dark:text-white/50">
                Verified Hours
              </dt>
              <dd className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                {data.serviceProgress.verifiedHours.toFixed(1)}h
              </dd>
            </div>
          </dl>
        </header>

        <section className="mt-6">
          {data.sessions.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">
              No community service / volunteer sessions have been recorded yet.
            </p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-black/15 text-left text-xs text-black/60 dark:border-white/15 dark:text-white/60">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Service / Org</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Grade</th>
                  <th className="py-2 pr-3 font-medium">Supervisor</th>
                  <th className="py-2 pr-3 font-medium">Verified</th>
                  <th className="py-2 text-right font-medium">Hours</th>
                </tr>
              </thead>
              <tbody>
                {data.sessions.map((s) => (
                  <tr
                    key={s.id}
                    className="border-b border-black/5 align-top dark:border-white/10"
                  >
                    <td className="py-2 pr-3 tabular-nums text-xs">
                      {s.activityDate}
                    </td>
                    <td className="py-2 pr-3">
                      <div className="font-medium">{s.activity}</div>
                      {s.organization ? (
                        <div className="text-xs text-black/60 dark:text-white/60">
                          {s.organization}
                        </div>
                      ) : null}
                      {s.notes ? (
                        <div className="text-xs text-black/50 dark:text-white/50">
                          {s.notes}
                        </div>
                      ) : null}
                      {!s.includeOnTranscript ? (
                        <div className="text-[11px] italic text-black/45 dark:text-white/45">
                          Not included on transcript
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3 text-xs">
                      {s.positionRole ?? "—"}
                    </td>
                    <td className="py-2 pr-3 text-xs tabular-nums">
                      {s.gradeLevel != null ? s.gradeLevel : "—"}
                    </td>
                    <td className="py-2 pr-3 text-xs">
                      <div>{s.supervisorName ?? "—"}</div>
                      {s.supervisorContact ? (
                        <div className="text-black/55 dark:text-white/55">
                          {s.supervisorContact}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 pr-3 text-xs">
                      {s.verified ? "Yes" : "Pending"}
                    </td>
                    <td className="py-2 text-right tabular-nums">
                      {s.hours.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-black/20 font-semibold dark:border-white/25">
                  <td colSpan={6} className="py-2.5 text-right text-xs uppercase tracking-wider text-black/60 dark:text-white/60">
                    Total Community Service Hours
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {data.sessions
                      .reduce((sum, s) => sum + s.hours, 0)
                      .toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </section>

        <section
          aria-label="Verification signatures"
          className="mt-10 grid grid-cols-1 gap-8 border-t border-black/10 pt-8 text-xs text-black/60 dark:border-white/15 dark:text-white/60 sm:grid-cols-3"
        >
          <div>
            <div className="h-10 border-b border-black/40 dark:border-white/40" />
            <p className="mt-1.5 font-medium">Student Signature</p>
          </div>
          <div>
            <div className="h-10 border-b border-black/40 dark:border-white/40" />
            <p className="mt-1.5 font-medium">Parent / Administrator Signature</p>
          </div>
          <div>
            <div className="h-10 border-b border-black/40 dark:border-white/40" />
            <p className="mt-1.5 font-medium">Date Verified</p>
          </div>
        </section>
      </article>
    </AppShell>
  );
}
