"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ALL_PACKET_SECTIONS,
  COMPLIANCE_PRESETS,
  buildPacketQueryString,
  buildPacketSectionList,
  getCompliancePreset,
  type CompliancePresetId,
  type PacketSectionKey,
} from "@/domain/compliance-packet";

export type CompliancePacketWorkspaceProps = {
  householdName: string;
  generatedDateISO: string;
  students: Array<{ id: string; name: string }>;
  selectedStudentId: string | null;
  schoolYears: Array<{
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
  }>;
  selectedSchoolYearId: string | null;
  initialPresetId: CompliancePresetId;
  initialSections: PacketSectionKey[];
  attendance: {
    presentDays: number;
    targetDaysDefault: number;
    totalHours: number;
    sickDays: number;
    holidayDays: number;
    fieldTripDays: number;
  };
  transcript: {
    courseCount: number;
    weightedGpa: string | null;
    unweightedGpa: string | null;
    totalCredits: number;
  };
  reading: { totalBooks: number; totalPages: number; totalHours: number };
  tripsAndService: {
    tripCount: number;
    tripHours: number;
    activityCount: number;
    volunteerHours: number;
    verifiedServiceHours: number;
    honorsCount: number;
  };
  samples: Array<{
    id: string;
    title: string;
    category: string;
    sampleDate: string;
    courseTitle: string | null;
    hasUploadedFile: boolean;
    attachmentName: string | null;
  }>;
};

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatShortDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTH_LABELS[monthIdx];
  if (!month || Number.isNaN(day)) return iso;
  return `${month} ${day}, ${year}`;
}

function formatPagesShort(pages: number): string {
  return pages === 1 ? "1 pg" : `${pages} pp`;
}

function formatCredits(credits: number): string {
  if (Number.isInteger(credits)) return String(credits);
  return credits.toFixed(1).replace(/\.0$/, "");
}

function statusPillClasses(statusLabel: string): string {
  if (statusLabel === "Ready") {
    return "bg-success-soft text-success";
  }
  if (statusLabel === "Pending") {
    return "bg-warning-soft text-warning";
  }
  return "bg-surface-muted text-muted";
}

function CheckSquareIcon({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        checked
          ? "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-accent bg-accent text-accent-foreground transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
          : "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border border-border-strong bg-surface text-transparent transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2"
      }
    >
      <svg
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-2.5 w-2.5"
      >
        <path d="M2.25 6.25 4.75 8.75 9.75 3.5" />
      </svg>
    </span>
  );
}

function PaperBrandMark() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#2563eb] text-white shadow-sm"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4.5 w-4.5"
      >
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
        <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
      </svg>
    </span>
  );
}

export function CompliancePacketWorkspace({
  householdName,
  generatedDateISO,
  students,
  selectedStudentId,
  schoolYears,
  selectedSchoolYearId,
  initialPresetId,
  initialSections,
  attendance,
  transcript,
  reading,
  tripsAndService,
  samples,
}: CompliancePacketWorkspaceProps) {
  const router = useRouter();

  const [presetId, setPresetId] = useState<CompliancePresetId>(initialPresetId);
  const [selectedSections, setSelectedSections] = useState<PacketSectionKey[]>(
    () =>
      initialSections.length > 0
        ? ALL_PACKET_SECTIONS.filter((k) => initialSections.includes(k))
        : ["cover", "attendance", "transcript", "reading", "trips_service", "portfolio"],
  );
  const [targetDaysInput, setTargetDaysInput] = useState<string>(() => {
    const initial =
      attendance.targetDaysDefault > 0
        ? attendance.targetDaysDefault
        : getCompliancePreset(initialPresetId).requiredDays;
    return String(initial);
  });
  const [loiFiled, setLoiFiled] = useState(false);
  const [loiDate, setLoiDate] = useState("");
  const [evaluationDone, setEvaluationDone] = useState(false);
  const [evaluationDue, setEvaluationDue] = useState("");
  const [excludedSampleIds, setExcludedSampleIds] = useState<string[]>([]);

  const activePreset = getCompliancePreset(presetId);
  const parsedTargetDays = Number.parseInt(targetDaysInput, 10);
  const safeTargetDays =
    Number.isFinite(parsedTargetDays) && parsedTargetDays > 0
      ? Math.min(366, parsedTargetDays)
      : activePreset.requiredDays;

  const activeExcludedIds = excludedSampleIds.filter((id) =>
    samples.some((sample) => sample.id === id),
  );
  const selectedSamples = samples.filter(
    (sample) => !activeExcludedIds.includes(sample.id),
  );
  const uploadedSampleCount = selectedSamples.filter(
    (sample) => sample.hasUploadedFile,
  ).length;
  const totalUploadedSampleCount = samples.filter(
    (sample) => sample.hasUploadedFile,
  ).length;

  const { sections, totalEstimatedPages, readyCount, includedCount, tocEntries } =
    buildPacketSectionList(
      {
        attendanceDays: attendance.presentDays,
        attendanceTargetDays: safeTargetDays,
        instructionalHours: attendance.totalHours,
        transcriptCourseCount: transcript.courseCount,
        readingBooks: reading.totalBooks,
        readingPages: reading.totalPages,
        tripCount: tripsAndService.tripCount,
        tripHours: tripsAndService.tripHours,
        activityCount: tripsAndService.activityCount,
        verifiedServiceHours: tripsAndService.verifiedServiceHours,
        honorsCount: tripsAndService.honorsCount,
        selectedSampleCount: selectedSamples.length,
        uploadedSampleCount,
        loiFiled,
        evaluationDone,
      },
      selectedSections,
    );

  const selectedStudent =
    students.find((s) => s.id === selectedStudentId) ?? students[0] ?? null;
  const selectedYear =
    schoolYears.find((y) => y.id === selectedSchoolYearId) ??
    schoolYears.find((y) => y.isActive) ??
    schoolYears[0] ??
    null;

  const studentLabel = selectedStudent?.name ?? "All Students";
  const yearLabel = selectedYear?.name ?? "School Year";
  const gpaDisplay = transcript.weightedGpa ?? transcript.unweightedGpa ?? "—";
  const gpaSubtitle = `${formatCredits(transcript.totalCredits)} cr · ${transcript.courseCount} ${transcript.courseCount === 1 ? "course" : "courses"}`;
  const attendancePct =
    safeTargetDays > 0
      ? Math.min(100, Math.round((attendance.presentDays / safeTargetDays) * 100))
      : 0;
  const portfolioIncluded = selectedSections.includes("portfolio");
  const effectivePages = Math.max(1, totalEstimatedPages);

  const query = buildPacketQueryString({
    studentId: selectedStudentId,
    schoolYearId: selectedSchoolYearId,
    preset: presetId,
    sections: selectedSections,
    targetDays: safeTargetDays,
    loiFiled,
    loiDate: loiDate || undefined,
    evaluationDone,
    evaluationDue: evaluationDue || undefined,
    excludedSampleIds: activeExcludedIds,
  });

  const exportHref = `/records/packet/export${query}`;
  const printHref = `/records/packet/print${query}`;

  function navigateWithScope(
    nextStudentId: string | null,
    nextSchoolYearId: string | null,
  ) {
    const scopeQuery = buildPacketQueryString({
      studentId: nextStudentId,
      schoolYearId: nextSchoolYearId,
      preset: presetId,
      sections: selectedSections,
      targetDays: safeTargetDays,
      loiFiled,
      loiDate: loiDate || undefined,
      evaluationDone,
      evaluationDue: evaluationDue || undefined,
    });
    router.push(`/records/packet${scopeQuery}`);
  }

  function handlePresetChange(nextId: string) {
    const nextPreset = COMPLIANCE_PRESETS.find((preset) => preset.id === nextId);
    if (!nextPreset) return;
    setPresetId(nextPreset.id);
    setTargetDaysInput(String(nextPreset.requiredDays));
  }

  function toggleSection(key: PacketSectionKey) {
    setSelectedSections((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key);
      }
      return ALL_PACKET_SECTIONS.filter((item) => item === key || prev.includes(item));
    });
  }

  function toggleSample(sampleId: string) {
    setExcludedSampleIds((prev) =>
      prev.includes(sampleId)
        ? prev.filter((id) => id !== sampleId)
        : [...prev, sampleId],
    );
  }

  function selectAllSamples() {
    setExcludedSampleIds([]);
  }

  function clearAllSamples() {
    setExcludedSampleIds(samples.map((sample) => sample.id));
  }

  return (
    <div className="space-y-5">
      {/* Top action bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Year-End Compliance Packet
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Assemble attendance ledgers, official grades, reading and service logs,
            and portfolio work samples into a printable PDF packet or downloadable ZIP
            archive.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a href={exportHref} className="ui-btn-secondary text-xs">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5"
            >
              <path d="M8 2.5v7.5" />
              <path d="m5 7 3 3 3-3" />
              <path d="M2.5 11.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1" />
            </svg>
            Download ZIP (Files + CSV)
          </a>
          <Link href={printHref} className="ui-btn-primary text-xs">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5"
            >
              <path d="M4.5 6V2.5h7V6" />
              <rect x="2.5" y="6" width="11" height="5" rx="1" />
              <path d="M4.5 9.5h7v4h-7z" />
            </svg>
            {`Print / Save PDF Packet (${totalEstimatedPages} pp)`}
          </Link>
        </div>
      </div>

      {/* Filter strip */}
      <div className="ui-card flex flex-wrap items-end gap-3 p-3.5">
        <div className="min-w-[180px] flex-1 sm:max-w-[240px]">
          <label
            htmlFor="packet-student-filter"
            className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted"
          >
            Student
          </label>
          <select
            id="packet-student-filter"
            value={selectedStudentId ?? ""}
            onChange={(e) =>
              navigateWithScope(e.target.value || null, selectedSchoolYearId)
            }
            className="ui-input py-1.5 text-xs"
          >
            {students.length === 0 ? (
              <option value="">No students yet</option>
            ) : (
              students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="min-w-[180px] flex-1 sm:max-w-[240px]">
          <label
            htmlFor="packet-year-filter"
            className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-muted"
          >
            School Year
          </label>
          <select
            id="packet-year-filter"
            value={selectedSchoolYearId ?? ""}
            onChange={(e) =>
              navigateWithScope(selectedStudentId, e.target.value || null)
            }
            className="ui-input py-1.5 text-xs"
          >
            {schoolYears.length === 0 ? (
              <option value="">All dates</option>
            ) : (
              schoolYears.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.name}
                  {year.isActive ? " (Active)" : ""}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="rounded-md border border-border bg-surface-muted px-2.5 py-1 font-mono text-[11px] text-foreground">
            {yearLabel}
          </span>
          {selectedYear ? (
            <span className="text-[11px]">
              {formatShortDate(selectedYear.startDate)} –{" "}
              {formatShortDate(selectedYear.endDate)}
            </span>
          ) : null}
        </div>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        {/* Left column: configuration cards */}
        <div className="space-y-4">
          {/* State Compliance Preset */}
          <section className="ui-card p-5" aria-labelledby="preset-heading">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="preset-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  State Compliance Preset
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {activePreset.description}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">
                {activePreset.shortLabel}
              </span>
            </div>

            <div className="mt-3">
              <label htmlFor="packet-preset-select" className="sr-only">
                State compliance preset
              </label>
              <select
                id="packet-preset-select"
                value={presetId}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="ui-input text-xs font-medium"
              >
                {COMPLIANCE_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {/* Required Days mini-card */}
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <label
                  htmlFor="packet-required-days"
                  className="block text-[11px] font-semibold text-foreground"
                >
                  Required Days
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    id="packet-required-days"
                    type="number"
                    min={1}
                    max={366}
                    step={1}
                    value={targetDaysInput}
                    onChange={(e) => setTargetDaysInput(e.target.value)}
                    className="ui-input py-1 font-mono text-xs tabular-nums"
                  />
                </div>
                <div className="mt-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-foreground">
                      {attendance.presentDays} logged
                    </span>
                    <span className="font-mono text-muted">{attendancePct}%</span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface"
                  >
                    <div
                      className={
                        attendancePct >= 100
                          ? "h-full rounded-full bg-success transition-all"
                          : "h-full rounded-full bg-accent transition-all"
                      }
                      style={{ width: `${attendancePct}%` }}
                    />
                  </div>
                  {activePreset.requiredHours != null ? (
                    <p className="mt-1.5 text-[10px] text-muted">
                      {attendance.totalHours.toFixed(1)} / {activePreset.requiredHours}{" "}
                      hrs target
                    </p>
                  ) : (
                    <p className="mt-1.5 text-[10px] text-muted">
                      {attendance.totalHours.toFixed(1)} instructional hrs
                    </p>
                  )}
                </div>
              </div>

              {/* Letter of Intent mini-card */}
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-foreground">
                    Letter of Intent
                  </span>
                  {activePreset.loiRequired ? (
                    <span className="rounded bg-warning-soft px-1.5 py-0.5 text-[10px] font-medium text-warning">
                      Req
                    </span>
                  ) : null}
                </div>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={loiFiled}
                    onChange={(e) => setLoiFiled(e.target.checked)}
                    className="peer sr-only"
                  />
                  <CheckSquareIcon checked={loiFiled} />
                  <span className="font-medium">Filed</span>
                </label>
                <div className="mt-2">
                  <label
                    htmlFor="packet-loi-date"
                    className="sr-only"
                  >
                    Letter of Intent filing date
                  </label>
                  <input
                    id="packet-loi-date"
                    type="date"
                    value={loiDate}
                    onChange={(e) => setLoiDate(e.target.value)}
                    className="ui-input py-1 text-[11px]"
                    aria-describedby="packet-loi-note"
                  />
                  <p
                    id="packet-loi-note"
                    className="mt-1.5 text-[10px] leading-tight text-muted"
                  >
                    {activePreset.loiNote}
                  </p>
                </div>
              </div>

              {/* Annual Evaluation mini-card */}
              <div className="rounded-lg border border-border bg-surface-muted p-3">
                <span className="block text-[11px] font-semibold text-foreground">
                  Annual Evaluation
                </span>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={evaluationDone}
                    onChange={(e) => setEvaluationDone(e.target.checked)}
                    className="peer sr-only"
                  />
                  <CheckSquareIcon checked={evaluationDone} />
                  <span className="font-medium">Complete</span>
                </label>
                <div className="mt-2">
                  <label
                    htmlFor="packet-eval-due"
                    className="sr-only"
                  >
                    Annual evaluation due date
                  </label>
                  <input
                    id="packet-eval-due"
                    type="date"
                    value={evaluationDue}
                    onChange={(e) => setEvaluationDue(e.target.value)}
                    className="ui-input py-1 text-[11px]"
                    aria-describedby="packet-eval-note"
                  />
                  <p
                    id="packet-eval-note"
                    className="mt-1.5 text-[10px] leading-tight text-muted"
                  >
                    {activePreset.evaluationNote}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Included Packet Sections */}
          <section className="ui-card overflow-hidden" aria-labelledby="sections-heading">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id="sections-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Included Packet Sections
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {studentLabel} · {yearLabel}
                </p>
              </div>
              <span
                className={
                  includedCount > 0 && readyCount === includedCount
                    ? "inline-flex items-center rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success"
                    : "inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground"
                }
              >
                {readyCount} of {includedCount} ready
              </span>
            </div>

            <div className="divide-y divide-border">
              {sections.map((section) => {
                const isSelected = selectedSections.includes(section.key);
                return (
                  <label
                    key={section.key}
                    className={
                      isSelected
                        ? "flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-muted/70"
                        : "flex cursor-pointer items-center gap-3 px-5 py-3 opacity-65 transition-colors hover:bg-surface-muted/70 hover:opacity-100"
                    }
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSection(section.key)}
                      className="peer sr-only"
                    />
                    <CheckSquareIcon checked={isSelected} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {section.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {section.description}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                      {formatPagesShort(section.estimatedPages)}
                    </span>
                    <span
                      className={`inline-flex w-16 shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusPillClasses(section.statusLabel)}`}
                    >
                      {section.statusLabel}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Portfolio Work Samples */}
          <section className="ui-card overflow-hidden" aria-labelledby="samples-heading">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id="samples-heading"
                  className="text-sm font-semibold text-foreground"
                >
                  Portfolio Work Samples
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {samples.length === 0
                    ? "Attach essays, lab reports, or art pieces to include in your packet."
                    : `${selectedSamples.length} of ${samples.length} included · ${uploadedSampleCount}/${totalUploadedSampleCount} uploaded files in ZIP`}
                </p>
              </div>
              {samples.length > 0 ? (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selectAllSamples}
                    disabled={selectedSamples.length === samples.length}
                    className="font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Select all
                  </button>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={clearAllSamples}
                    disabled={selectedSamples.length === 0}
                    className="font-medium text-muted hover:text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Clear
                  </button>
                </div>
              ) : null}
            </div>

            {samples.length === 0 ? (
              <div className="flex flex-col items-start justify-between gap-3 px-5 py-5 sm:flex-row sm:items-center">
                <p className="text-xs text-muted">
                  No portfolio work samples found for {studentLabel} in {yearLabel}.
                </p>
                <Link
                  href={
                    selectedStudentId
                      ? `/portfolio?student=${selectedStudentId}`
                      : "/portfolio"
                  }
                  className="ui-btn-secondary shrink-0 text-xs"
                >
                  Add work samples
                </Link>
              </div>
            ) : (
              <>
                {!portfolioIncluded ? (
                  <div className="border-b border-border bg-warning-soft px-5 py-2 text-[11px] font-medium text-warning">
                    Portfolio Work Samples section is unchecked above. Re-enable it to
                    include these items in the PDF and ZIP.
                  </div>
                ) : null}
                <div className="divide-y divide-border">
                  {samples.map((sample) => {
                    const isChecked = !activeExcludedIds.includes(sample.id);
                    return (
                      <label
                        key={sample.id}
                        className={
                          isChecked
                            ? "flex cursor-pointer items-center gap-3 px-5 py-2.5 transition-colors hover:bg-surface-muted/70"
                            : "flex cursor-pointer items-center gap-3 px-5 py-2.5 opacity-60 transition-colors hover:bg-surface-muted/70 hover:opacity-100"
                        }
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSample(sample.id)}
                          className="peer sr-only"
                        />
                        <CheckSquareIcon checked={isChecked} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-foreground">
                            {sample.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-muted">
                            {sample.category} · {formatShortDate(sample.sampleDate)}
                            {sample.courseTitle ? ` · ${sample.courseTitle}` : ""}
                          </p>
                        </div>
                        {sample.hasUploadedFile ? (
                          <span
                            title={sample.attachmentName ?? "Uploaded attachment"}
                            className="inline-flex shrink-0 items-center rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent"
                          >
                            ZIP file
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-muted">
                            Entry
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>

        {/* Right column: Live US-Letter Preview Sheet */}
        <aside className="rounded-xl border border-border bg-surface-muted p-5 lg:sticky lg:top-6">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">
              {`Live Preview · Page 1 of ${effectivePages}`}
            </span>
            <span className="rounded-full border border-border-strong bg-surface px-2.5 py-0.5 font-mono text-[10px] font-medium text-muted">
              US Letter · 8.5 × 11 in
            </span>
          </div>

          {/* Real white paper sheet (intentionally light regardless of app theme) */}
          <div className="flex min-h-[540px] flex-col justify-between rounded-md bg-white p-7 text-[#141820] shadow-lg ring-1 ring-black/5 sm:p-8">
            <div>
              {/* Top rule + masthead */}
              <div className="border-t-2 border-[#2563eb] pt-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2563eb]">
                      {householdName}
                    </p>
                    <h2 className="mt-1.5 text-xl font-bold leading-tight tracking-tight text-[#141820]">
                      {yearLabel} Compliance Packet
                    </h2>
                    <p className="mt-1 text-xs text-[#5d6675]">
                      {studentLabel} · {activePreset.shortLabel}
                    </p>
                  </div>
                  <PaperBrandMark />
                </div>
              </div>

              {/* 3 KPI boxes */}
              <div className="mt-6 grid grid-cols-3 gap-2.5">
                <div className="rounded-md border border-[#141820]/10 bg-[#f6f7f9] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5d6675]">
                    Attendance
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#141820]">
                    {attendance.presentDays} days
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#5d6675]">
                    {attendance.totalHours.toFixed(1)} hrs · {safeTargetDays}d goal
                  </p>
                </div>

                <div className="rounded-md border border-[#141820]/10 bg-[#f6f7f9] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5d6675]">
                    GPA / Credits
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#141820]">
                    {gpaDisplay}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-[#5d6675]">
                    {gpaSubtitle}
                  </p>
                </div>

                <div className="rounded-md border border-[#141820]/10 bg-[#f6f7f9] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5d6675]">
                    Reading &amp; Service
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#141820]">
                    {reading.totalBooks}{" "}
                    {reading.totalBooks === 1 ? "book" : "books"}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#5d6675]">
                    {tripsAndService.verifiedServiceHours.toFixed(1)} verified hrs
                  </p>
                </div>
              </div>

              {/* Table of contents */}
              <div className="mt-7">
                <div className="flex items-center justify-between border-b border-[#141820]/12 pb-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#5d6675]">
                    Packet Table of Contents
                  </p>
                  <span className="font-mono text-[10px] text-[#5d6675]">
                    {totalEstimatedPages} {totalEstimatedPages === 1 ? "page" : "pages"}
                  </span>
                </div>

                {tocEntries.length === 0 ? (
                  <p className="mt-4 text-xs italic text-[#5d6675]">
                    No inner sections selected yet. Check sections on the left to build
                    your packet outline.
                  </p>
                ) : (
                  <ol className="mt-3.5 space-y-2.5">
                    {tocEntries.map((entry) => (
                      <li
                        key={entry.number}
                        className="flex items-baseline gap-2 text-[11px] leading-snug"
                      >
                        <span className="w-4 shrink-0 font-mono text-[10px] tabular-nums text-[#2563eb]">
                          {String(entry.number).padStart(2, "0")}
                        </span>
                        <span className="min-w-0 font-medium text-[#141820]">
                          {entry.title}
                        </span>
                        <span
                          aria-hidden="true"
                          className="min-w-3 flex-1 border-b border-dotted border-[#141820]/25"
                        />
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#5d6675]">
                          p. {entry.startPage}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Subtle filing status strip */}
              <div className="mt-6 flex flex-wrap items-center gap-2 text-[10px] text-[#5d6675]">
                <span className="rounded border border-[#141820]/10 bg-[#f6f7f9] px-2 py-0.5">
                  LOI: {loiFiled ? (loiDate ? `Filed ${formatShortDate(loiDate)}` : "Filed") : "Pending"}
                </span>
                <span className="rounded border border-[#141820]/10 bg-[#f6f7f9] px-2 py-0.5">
                  Eval: {evaluationDone ? "Complete" : evaluationDue ? `Due ${formatShortDate(evaluationDue)}` : "Pending"}
                </span>
                {attendance.sickDays > 0 || attendance.holidayDays > 0 || attendance.fieldTripDays > 0 ? (
                  <span className="rounded border border-[#141820]/10 bg-[#f6f7f9] px-2 py-0.5">
                    {attendance.fieldTripDays} trip · {attendance.sickDays} sick ·{" "}
                    {attendance.holidayDays} holiday
                  </span>
                ) : null}
              </div>
            </div>

            {/* Footer signature block */}
            <footer className="mt-10 border-t border-[#141820]/12 pt-5">
              <div className="grid grid-cols-[1fr_auto] items-end gap-6">
                <div>
                  <div className="h-7 border-b border-[#141820]/35" />
                  <p className="mt-1.5 text-[10px] font-medium text-[#5d6675]">
                    Parent / Administrator Signature
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[11px] font-medium tabular-nums text-[#141820]">
                    {formatShortDate(generatedDateISO)}
                  </p>
                  <p className="mt-1.5 text-[10px] font-medium text-[#5d6675]">
                    Generated Date
                  </p>
                </div>
              </div>
            </footer>
          </div>
        </aside>
      </div>
    </div>
  );
}
