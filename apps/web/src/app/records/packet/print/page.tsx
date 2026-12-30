import Link from "next/link";
import { requireParent } from "@/auth/session";
import { PrintButton } from "@/components/print-button";
import { formatISODate } from "@/domain/calendar";
import {
  buildPacketQueryString,
  buildPacketSectionList,
  getCompliancePreset,
  parsePacketSections,
} from "@/domain/compliance-packet";
import { getCompliancePacketData } from "@/server/compliance-packet";

type Props = {
  searchParams: Promise<{
    student?: string;
    year?: string;
    preset?: string;
    sections?: string;
    targetDays?: string;
    loiFiled?: string;
    loiDate?: string;
    evalDone?: string;
    evalDue?: string;
    exclude?: string;
  }>;
};

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num);
}

export default async function CompliancePacketPrintPage({
  searchParams,
}: Props) {
  const session = await requireParent();
  const params = await searchParams;
  const preset = getCompliancePreset(params.preset);
  const selectedSections = parsePacketSections(params.sections);
  const targetDaysOverride = parsePositiveInt(params.targetDays);
  const loiFiled = params.loiFiled === "1";
  const loiDate = params.loiDate ?? "";
  const evaluationDone = params.evalDone === "1";
  const evaluationDue = params.evalDue ?? "";
  const excludedIds = new Set(
    (params.exclude ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const data = await getCompliancePacketData(session.userId, {
    studentId: params.student ?? null,
    schoolYearId: params.year ?? null,
    presetId: preset.id,
    targetDays: targetDaysOverride,
    includeFileData: false,
  });

  const selectedSamples = data.samples.filter((s) => !excludedIds.has(s.id));
  const included = new Set(selectedSections);
  const plan = buildPacketSectionList(
    {
      ...data.counts,
      selectedSampleCount: selectedSamples.length,
      uploadedSampleCount: selectedSamples.filter((s) => s.hasUploadedFile).length,
      loiFiled,
      evaluationDone,
    },
    selectedSections,
  );

  const backQuery = buildPacketQueryString({
    studentId: data.selectedStudent?.id,
    schoolYearId: data.selectedSchoolYear?.id,
    preset: preset.id,
    sections: selectedSections,
    targetDays: data.targetDays,
    loiFiled,
    loiDate,
    evaluationDone,
    evaluationDue,
    excludedSampleIds: [...excludedIds],
  });

  const yearName = data.selectedSchoolYear?.name ?? "Academic Year";
  const studentName = data.selectedStudent?.name ?? "Student";
  const householdName = data.household?.name ?? "Homeschool Academy";
  const todayISO = formatISODate(new Date());

  return (
    <div className="min-h-screen bg-[#e9edf2] text-[#141820] print:bg-white">
      {/* Toolbar hidden when printing */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-black/10 bg-white/95 px-6 py-3 backdrop-blur print:hidden">
        <div className="flex items-center gap-3">
          <Link
            href={`/records/packet${backQuery}`}
            className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#141820] hover:bg-black/5"
          >
            ← Back to Builder
          </Link>
          <span className="text-sm font-semibold">
            {yearName} Compliance Packet · {studentName}
          </span>
          <span className="rounded-full bg-[#eff6ff] px-2.5 py-0.5 text-xs font-semibold text-[#2563eb]">
            {plan.totalEstimatedPages} est. pp
          </span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={`/records/packet/export${backQuery}`}
            className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#141820] hover:bg-black/5"
          >
            Download ZIP
          </a>
          <PrintButton />
        </div>
      </div>

      {/* Printable US-Letter sheets */}
      <main className="mx-auto max-w-[816px] space-y-6 px-4 py-6 print:max-w-none print:space-y-0 print:p-0">
        {included.has("cover") ? (
          <section className="flex min-h-[1000px] flex-col justify-between rounded-md bg-white p-12 shadow-md print:min-h-0 print:break-after-page print:rounded-none print:p-10 print:shadow-none">
            <div>
              <div className="flex items-start justify-between border-b-2 border-[#141820] pb-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
                    {householdName} · Homeschool Portfolio
                  </p>
                  <h1 className="mt-1.5 text-3xl font-bold tracking-tight">
                    {yearName} Compliance Packet
                  </h1>
                  <p className="mt-1 text-sm text-[#5d6675]">
                    Student:{" "}
                    <strong className="text-[#141820]">{studentName}</strong> ·{" "}
                    {preset.label}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563eb] text-white"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    className="h-5 w-5"
                  >
                    <path d="M3 10.5 12 3l9 7.5" />
                    <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
                    <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
                  </svg>
                </span>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4">
                <div className="rounded-lg bg-[#f6f7f9] p-4">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5d6675]">
                    Attendance
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">
                    {data.attendance.summary.presentDays} days
                  </p>
                  <p className="text-xs text-[#15803d]">
                    {data.attendance.summary.totalHours.toFixed(1)} instructional
                    hrs (goal {data.targetDays})
                  </p>
                </div>
                <div className="rounded-lg bg-[#f6f7f9] p-4">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5d6675]">
                    GPA &amp; Credits
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">
                    {data.transcript.cumulativeWeightedGpa != null
                      ? `${data.transcript.cumulativeWeightedGpa.toFixed(2)} W`
                      : data.transcript.yearGpa != null
                        ? data.transcript.yearGpa.toFixed(2)
                        : "—"}
                  </p>
                  <p className="text-xs text-[#5d6675]">
                    {data.transcript.totalCreditsEarned} credits ·{" "}
                    {data.transcript.courses.length} courses
                  </p>
                </div>
                <div className="rounded-lg bg-[#f6f7f9] p-4">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#5d6675]">
                    Reading &amp; Service
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums">
                    {data.reading.summary.totalBooks} books
                  </p>
                  <p className="text-xs text-[#5d6675]">
                    {data.activities.verifiedVolunteerHours.toFixed(1)} verified
                    service hrs
                  </p>
                </div>
              </div>

              <h2 className="mt-10 text-xs font-bold uppercase tracking-[0.08em] text-[#5d6675]">
                Packet Table of Contents
              </h2>
              <div className="mt-3 space-y-2.5 text-sm">
                {plan.tocEntries.map((entry) => (
                  <div
                    key={entry.number}
                    className="flex items-center justify-between border-b border-dotted border-black/20 pb-1.5"
                  >
                    <span>
                      {entry.number}. {entry.title}
                    </span>
                    <span className="font-mono text-xs text-[#5d6675]">
                      p. {entry.startPage}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-10 border-t border-black/15 pt-8">
              <div>
                <div className="h-8 border-b border-[#64748b]" />
                <p className="mt-1.5 text-xs text-[#5d6675]">
                  Parent / Administrator Signature · Date
                </p>
              </div>
              <div className="text-right text-xs text-[#5d6675]">
                <p className="font-medium text-[#141820]">{preset.shortLabel}</p>
                <p className="mt-0.5">Generated {todayISO}</p>
                <p className="mt-0.5">
                  {data.selectedSchoolYear
                    ? `${data.selectedSchoolYear.startDate} to ${data.selectedSchoolYear.endDate}`
                    : "Current academic year"}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {included.has("attendance") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:break-after-page print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              Attendance Ledger &amp; Summary
            </h2>
            <p className="mt-2 text-xs text-[#5d6675]">
              Present: <strong>{data.attendance.summary.presentDays}</strong> /{" "}
              {data.targetDays} target days · Instructional Hours:{" "}
              <strong>{data.attendance.summary.totalHours.toFixed(1)}h</strong> ·
              Sick: {data.attendance.summary.sickDays} · Holiday:{" "}
              {data.attendance.summary.holidayDays} · Field Trips:{" "}
              {data.trips.items.length}
            </p>
            {data.attendance.records.length === 0 ? (
              <p className="mt-4 text-sm text-[#5d6675]">
                No attendance records logged for this period.
              </p>
            ) : (
              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/15 bg-[#f6f7f9] text-left uppercase tracking-wide text-[#5d6675]">
                    <th className="px-2.5 py-2">Date</th>
                    <th className="px-2.5 py-2">Status</th>
                    <th className="px-2.5 py-2">Minutes</th>
                    <th className="px-2.5 py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {data.attendance.records.map((r) => (
                    <tr key={r.id}>
                      <td className="px-2.5 py-1.5 font-mono">{r.recordDate}</td>
                      <td className="px-2.5 py-1.5 capitalize">
                        {r.status.replaceAll("_", " ")}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums">
                        {r.instructionalMinutes}
                      </td>
                      <td className="px-2.5 py-1.5 text-[#5d6675]">
                        {r.notes ?? ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ) : null}

        {included.has("transcript") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:break-after-page print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              Official Grades &amp; Transcript Summary
            </h2>
            <p className="mt-2 text-xs text-[#5d6675]">
              Credits Earned:{" "}
              <strong>{data.transcript.totalCreditsEarned}</strong> · Year GPA:{" "}
              <strong>
                {data.transcript.yearGpa != null
                  ? data.transcript.yearGpa.toFixed(2)
                  : "—"}
              </strong>
              {data.transcript.cumulativeWeightedGpa != null
                ? ` · Cumulative Weighted: ${data.transcript.cumulativeWeightedGpa.toFixed(2)}`
                : ""}
            </p>
            {data.transcript.courses.length === 0 ? (
              <p className="mt-4 text-sm text-[#5d6675]">
                No graded courses recorded for this school year.
              </p>
            ) : (
              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/15 bg-[#f6f7f9] text-left uppercase tracking-wide text-[#5d6675]">
                    <th className="px-2.5 py-2">Course</th>
                    <th className="px-2.5 py-2">Credits</th>
                    <th className="px-2.5 py-2">Grade</th>
                    <th className="px-2.5 py-2">GPA Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {data.transcript.courses.map((course) => (
                    <tr key={course.id}>
                      <td className="px-2.5 py-2 font-medium">
                        {course.title}
                      </td>
                      <td className="px-2.5 py-2 tabular-nums">
                        {course.credits.toFixed(2)}
                      </td>
                      <td className="px-2.5 py-2">
                        {course.gradePercent != null
                          ? `${course.gradePercent}%${course.letter ? ` ${course.letter}` : ""}`
                          : (course.letter ?? "—")}
                      </td>
                      <td className="px-2.5 py-2 tabular-nums">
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
        ) : null}

        {included.has("reading") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:break-after-page print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              Reading Log &amp; Literature List
            </h2>
            <p className="mt-2 text-xs text-[#5d6675]">
              {data.reading.summary.totalBooks} books ·{" "}
              {data.reading.summary.totalPages.toLocaleString()} pages ·{" "}
              {data.reading.summary.totalHours} hrs
            </p>
            {data.reading.logs.length === 0 ? (
              <p className="mt-4 text-sm text-[#5d6675]">
                No reading logs recorded for this period.
              </p>
            ) : (
              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/15 bg-[#f6f7f9] text-left uppercase tracking-wide text-[#5d6675]">
                    <th className="px-2.5 py-2">Finished</th>
                    <th className="px-2.5 py-2">Title</th>
                    <th className="px-2.5 py-2">Author</th>
                    <th className="px-2.5 py-2">Pages</th>
                    <th className="px-2.5 py-2">Minutes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {data.reading.logs.map((r) => (
                    <tr key={r.id}>
                      <td className="px-2.5 py-1.5 font-mono">{r.dateFinished}</td>
                      <td className="px-2.5 py-1.5 font-medium">{r.title}</td>
                      <td className="px-2.5 py-1.5 text-[#5d6675]">
                        {r.author ?? ""}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums">{r.pages}</td>
                      <td className="px-2.5 py-1.5 tabular-nums">
                        {r.minutesRead}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ) : null}

        {included.has("trips_service") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:break-after-page print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              Field Trips, Community Service &amp; Honors
            </h2>
            <h3 className="mt-5 text-sm font-semibold">
              Field Trips ({data.trips.items.length} ·{" "}
              {data.trips.totalHours.toFixed(1)} hrs)
            </h3>
            {data.trips.items.length === 0 ? (
              <p className="mt-1 text-xs text-[#5d6675]">No field trips logged.</p>
            ) : (
              <ul className="mt-2 divide-y divide-black/10 text-xs">
                {data.trips.items.map((t) => (
                  <li key={t.id} className="flex justify-between py-1.5">
                    <span>
                      <strong>{t.title}</strong>
                      {t.location ? ` · ${t.location}` : ""}
                    </span>
                    <span className="font-mono text-[#5d6675]">
                      {t.tripDate} · {t.hours}h
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mt-6 text-sm font-semibold">
              Activities &amp; Service ({data.activities.totalHours.toFixed(1)}{" "}
              hrs · {data.activities.verifiedVolunteerHours.toFixed(1)} hrs
              verified service)
            </h3>
            {data.activities.items.length === 0 ? (
              <p className="mt-1 text-xs text-[#5d6675]">
                No extracurricular or service hours logged.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-black/10 text-xs">
                {data.activities.items.map((a) => (
                  <li key={a.id} className="flex justify-between py-1.5">
                    <span>
                      <strong>{a.activity}</strong> ({a.category})
                      {a.organization ? ` · ${a.organization}` : ""}
                      {a.verified ? " · ✓ Verified" : ""}
                    </span>
                    <span className="font-mono text-[#5d6675]">
                      {a.activityDate} · {a.hours}h
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <h3 className="mt-6 text-sm font-semibold">
              Honors &amp; Awards ({data.honors.length})
            </h3>
            {data.honors.length === 0 ? (
              <p className="mt-1 text-xs text-[#5d6675]">No honors recorded.</p>
            ) : (
              <ul className="mt-2 divide-y divide-black/10 text-xs">
                {data.honors.map((h) => (
                  <li key={h.id} className="flex justify-between py-1.5">
                    <span>
                      <strong>{h.title}</strong>
                      {h.organization ? ` · ${h.organization}` : ""}
                    </span>
                    <span className="capitalize text-[#5d6675]">
                      {h.level}
                      {h.awardDate ? ` · ${h.awardDate}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {included.has("portfolio") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:break-after-page print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              Portfolio Work Samples Index ({selectedSamples.length})
            </h2>
            {selectedSamples.length === 0 ? (
              <p className="mt-4 text-sm text-[#5d6675]">
                No portfolio work samples selected.
              </p>
            ) : (
              <table className="mt-4 w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-black/15 bg-[#f6f7f9] text-left uppercase tracking-wide text-[#5d6675]">
                    <th className="px-2.5 py-2">Date</th>
                    <th className="px-2.5 py-2">Title</th>
                    <th className="px-2.5 py-2">Course</th>
                    <th className="px-2.5 py-2">Category</th>
                    <th className="px-2.5 py-2">Attachment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10">
                  {selectedSamples.map((s) => (
                    <tr key={s.id}>
                      <td className="px-2.5 py-2 font-mono">{s.sampleDate}</td>
                      <td className="px-2.5 py-2 font-medium">{s.title}</td>
                      <td className="px-2.5 py-2 text-[#5d6675]">
                        {s.courseTitle ?? "—"}
                      </td>
                      <td className="px-2.5 py-2 capitalize">{s.category}</td>
                      <td className="px-2.5 py-2 text-[#5d6675]">
                        {s.attachmentName ?? (s.attachmentUrl ? "External link" : "—")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        ) : null}

        {included.has("checklist") ? (
          <section className="rounded-md bg-white p-10 shadow-md print:rounded-none print:shadow-none">
            <h2 className="border-b border-black/15 pb-2 text-lg font-bold">
              State Compliance Filing Checklist
            </h2>
            <p className="mt-2 text-xs text-[#5d6675]">
              Preset: <strong>{preset.label}</strong> — {preset.description}
            </p>
            <ul className="mt-5 space-y-3 text-sm">
              <li className="flex items-center justify-between rounded-lg border border-black/10 px-4 py-3">
                <span>
                  <strong>Letter / Notice of Intent</strong> — {preset.loiNote}
                </span>
                <span className="text-xs font-semibold">
                  {loiFiled
                    ? `✓ Filed${loiDate ? ` (${loiDate})` : ""}`
                    : "Pending"}
                </span>
              </li>
              <li className="flex items-center justify-between rounded-lg border border-black/10 px-4 py-3">
                <span>
                  <strong>Attendance Requirement</strong> —{" "}
                  {data.attendance.summary.presentDays} / {data.targetDays} days
                </span>
                <span className="text-xs font-semibold">
                  {data.attendance.summary.presentDays >= data.targetDays
                    ? "✓ Met"
                    : `${data.targetDays - data.attendance.summary.presentDays} remaining`}
                </span>
              </li>
              <li className="flex items-center justify-between rounded-lg border border-black/10 px-4 py-3">
                <span>
                  <strong>Annual Evaluation</strong> — {preset.evaluationNote}
                </span>
                <span className="text-xs font-semibold">
                  {evaluationDone
                    ? "✓ Complete"
                    : evaluationDue
                      ? `Due ${evaluationDue}`
                      : "Pending"}
                </span>
              </li>
            </ul>
            <div className="mt-10 grid grid-cols-2 gap-10 border-t border-black/15 pt-8">
              <div>
                <div className="h-8 border-b border-[#64748b]" />
                <p className="mt-1.5 text-xs text-[#5d6675]">
                  Parent / Administrator Signature · Date
                </p>
              </div>
              <div>
                <div className="h-8 border-b border-[#64748b]" />
                <p className="mt-1.5 text-xs text-[#5d6675]">
                  Evaluator / Reviewer Signature · Date
                </p>
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
