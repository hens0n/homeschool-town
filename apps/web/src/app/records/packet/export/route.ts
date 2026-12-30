import { NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { attendanceCsv } from "@/domain/attendance";
import {
  buildPacketZipFilename,
  parsePacketSections,
  sanitizePacketFilename,
} from "@/domain/compliance-packet";
import { formatCsv } from "@/domain/csv";
import {
  activitiesServiceCsv,
  honorLevelLabel,
} from "@/domain/transcript-activities";
import { isUuid } from "@/domain/uuid";
import { createZipArchive } from "@/domain/zip";
import { getCompliancePacketData } from "@/server/compliance-packet";

function extensionForMime(mime: string | null): string {
  switch (mime) {
    case "application/pdf":
      return "pdf";
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "text/plain":
      return "txt";
    default:
      return "bin";
  }
}

function safeSampleBasename(
  attachmentName: string | null,
  title: string,
  mimeType: string | null,
): string {
  if (attachmentName && attachmentName.trim()) {
    return sanitizePacketFilename(
      attachmentName.replaceAll("..", "_"),
      "sample",
    );
  }
  const ext = extensionForMime(mimeType);
  const base = sanitizePacketFilename(title.replaceAll("..", "_"), "sample");
  return `${base}.${ext}`;
}

function cleanNoteParam(raw: string | null): string {
  if (!raw) return "";
  return raw.replaceAll(/[\x00-\x1f\x7f]/g, " ").trim().slice(0, 120);
}

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "parent") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const studentParam = url.searchParams.get("student");
  const yearParam = url.searchParams.get("year");
  const presetParam = url.searchParams.get("preset");
  const sections = parsePacketSections(url.searchParams.get("sections"));
  const sectionSet = new Set(sections);

  const targetDaysRaw = url.searchParams.get("targetDays");
  const parsedTargetDays = targetDaysRaw ? Number(targetDaysRaw) : NaN;
  const targetDays =
    Number.isFinite(parsedTargetDays) && parsedTargetDays > 0
      ? Math.round(parsedTargetDays)
      : null;

  const loiFiledParam = url.searchParams.get("loiFiled");
  const loiFiled = loiFiledParam === "1" || loiFiledParam === "true";
  const loiDate = cleanNoteParam(url.searchParams.get("loiDate"));

  const evalDoneParam = url.searchParams.get("evalDone");
  const evalDone = evalDoneParam === "1" || evalDoneParam === "true";
  const evalDue = cleanNoteParam(url.searchParams.get("evalDue"));

  const excludeRaw = url.searchParams.get("exclude") ?? "";
  const excludedIds = new Set(
    excludeRaw
      .split(",")
      .map((s) => s.trim())
      .filter((s) => isUuid(s)),
  );

  const packet = await getCompliancePacketData(session.userId, {
    studentId: studentParam,
    schoolYearId: yearParam,
    presetId: presetParam,
    targetDays,
    includeFileData: true,
  });

  if (!packet.selectedStudent) {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  const studentName = packet.selectedStudent.name;
  const schoolYearLabel =
    packet.selectedSchoolYear?.name ??
    packet.household?.schoolYearLabel ??
    "School Year";
  const includedSamples = packet.samples.filter((s) => !excludedIds.has(s.id));

  const entries: Array<{ name: string; data: Uint8Array | string }> = [];
  const sampleFileEntries: Array<{ name: string; data: Uint8Array }> = [];
  const sampleZipPathById = new Map<string, string>();

  if (sectionSet.has("portfolio")) {
    const padWidth = Math.max(2, String(includedSamples.length).length);
    for (let i = 0; i < includedSamples.length; i += 1) {
      const sample = includedSamples[i];
      if (!sample.attachmentData) continue;
      const bytes = new Uint8Array(
        Buffer.from(sample.attachmentData, "base64"),
      );
      if (bytes.byteLength === 0) continue;
      const indexPrefix = String(i + 1).padStart(padWidth, "0");
      const safeFile = safeSampleBasename(
        sample.attachmentName,
        sample.title,
        sample.attachmentMimeType,
      );
      const zipPath = `samples/${indexPrefix}-${safeFile}`;
      sampleFileEntries.push({ name: zipPath, data: bytes });
      sampleZipPathById.set(sample.id, zipPath);
    }
  }

  const summaryLines = [
    "HOMESCHOOL COMPLIANCE & PORTFOLIO PACKET",
    "========================================",
    "",
    `Generated: ${packet.generatedAt}`,
    `Household / School: ${packet.household?.name ?? "Homeschool"}`,
    `Account Number: ${packet.household?.accountNumber ?? "N/A"}`,
    `Student: ${studentName}`,
    `School Year: ${schoolYearLabel}`,
    packet.selectedSchoolYear
      ? `Year Dates: ${packet.selectedSchoolYear.startDate} to ${packet.selectedSchoolYear.endDate}`
      : "Year Dates: All recorded dates",
    "",
    "STATE COMPLIANCE PRESET",
    "-----------------------",
    `Preset: ${packet.preset.label}`,
    `Required Days: ${packet.targetDays}`,
    packet.preset.requiredHours != null
      ? `Required Hours: ${packet.preset.requiredHours}`
      : "Required Hours: None specified",
    `LOI Requirement: ${packet.preset.loiRequired ? "Required" : "Not required"} (${packet.preset.loiNote})`,
    `Evaluation Note: ${packet.preset.evaluationNote}`,
    "",
    "PACKET KPI SUMMARY",
    "------------------",
    `Attendance: ${packet.attendance.summary.presentDays} / ${packet.attendance.summary.targetDays} present days (${packet.attendance.summary.progressPercent}%)`,
    `Instructional Hours: ${packet.attendance.summary.totalHours.toFixed(1)} hrs`,
    `Transcript Courses: ${packet.transcript.courses.length}`,
    `Credits Earned (Year): ${packet.transcript.totalCreditsEarned}`,
    `Year GPA: ${packet.transcript.yearGpa != null ? packet.transcript.yearGpa.toFixed(2) : "N/A"}`,
    `Cumulative Unweighted GPA: ${packet.transcript.cumulativeUnweightedGpa != null ? packet.transcript.cumulativeUnweightedGpa.toFixed(2) : "N/A"}`,
    `Cumulative Weighted GPA: ${packet.transcript.cumulativeWeightedGpa != null ? packet.transcript.cumulativeWeightedGpa.toFixed(2) : "N/A"}`,
    `Reading Log: ${packet.reading.summary.totalBooks} books · ${packet.reading.summary.totalPages} pages · ${packet.reading.summary.totalHours.toFixed(1)} hrs`,
    `Field Trips: ${packet.trips.items.length} trips · ${packet.trips.totalHours.toFixed(1)} hrs`,
    `Activities & Service: ${packet.activities.items.length} entries · ${packet.activities.totalHours.toFixed(1)} total hrs · ${packet.activities.verifiedVolunteerHours.toFixed(1)} verified service hrs`,
    `Honors & Awards: ${packet.honors.length}`,
    `Portfolio Samples Included: ${sectionSet.has("portfolio") ? includedSamples.length : 0} (${sampleFileEntries.length} uploaded files attached)`,
    "",
    "FILING CHECKLIST",
    "----------------",
    `Notice / Letter of Intent Filed: ${loiFiled ? "Yes" : "No"}${loiDate ? ` (Date: ${loiDate})` : ""}`,
    `Annual Evaluation Complete: ${evalDone ? "Yes" : "No"}${evalDue ? ` (Due: ${evalDue})` : ""}`,
    "",
    "INCLUDED SECTIONS",
    "-----------------",
    ...sections.map((section) => `- ${section}`),
    "",
  ];

  entries.push({
    name: "00-summary.txt",
    data: summaryLines.join("\r\n"),
  });

  if (sectionSet.has("attendance")) {
    entries.push({
      name: "01-attendance.csv",
      data: attendanceCsv(
        packet.attendance.records.map((row) => ({
          recordDate: row.recordDate,
          studentName,
          status: row.status,
          instructionalMinutes: row.instructionalMinutes,
          notes: row.notes,
        })),
      ),
    });
  }

  if (sectionSet.has("transcript")) {
    const rows: Array<ReadonlyArray<string | number | null>> =
      packet.transcript.courses.map((course) => [
        course.title,
        course.credits,
        course.creditsEarned,
        course.gradePercent != null ? course.gradePercent : "",
        course.letter ?? "",
        course.gpaPoints != null ? course.gpaPoints : "",
      ]);
    rows.push([]);
    rows.push([
      "Total Credits Earned (Year)",
      "",
      packet.transcript.totalCreditsEarned,
      "",
      "",
      "",
    ]);
    rows.push([
      "Year GPA (Unweighted)",
      "",
      "",
      "",
      "",
      packet.transcript.yearGpa != null
        ? packet.transcript.yearGpa.toFixed(2)
        : "",
    ]);
    if (packet.transcript.cumulativeUnweightedGpa != null) {
      rows.push([
        "Cumulative Unweighted GPA (4-Year Plan)",
        "",
        "",
        "",
        "",
        packet.transcript.cumulativeUnweightedGpa.toFixed(2),
      ]);
    }
    if (packet.transcript.cumulativeWeightedGpa != null) {
      rows.push([
        "Cumulative Weighted GPA (4-Year Plan)",
        "",
        "",
        "",
        "",
        packet.transcript.cumulativeWeightedGpa.toFixed(2),
      ]);
    }

    entries.push({
      name: "02-grades-transcript.csv",
      data: formatCsv(
        [
          "Course",
          "Credits Attempted",
          "Credits Earned",
          "Percent Grade",
          "Letter Grade",
          "GPA Points",
        ],
        rows,
      ),
    });
  }

  if (sectionSet.has("reading")) {
    entries.push({
      name: "03-reading-log.csv",
      data: formatCsv(
        [
          "Date Finished",
          "Title",
          "Author",
          "Pages",
          "Minutes Read",
          "Rating",
          "Notes",
        ],
        packet.reading.logs.map((log) => [
          log.dateFinished,
          log.title,
          log.author ?? "",
          log.pages,
          log.minutesRead,
          log.rating ?? "",
          log.notes ?? "",
        ]),
      ),
    });
  }

  if (sectionSet.has("trips_service")) {
    entries.push({
      name: "04-field-trips.csv",
      data: formatCsv(
        ["Date", "Title", "Location", "Hours", "Subject", "Notes"],
        packet.trips.items.map((trip) => [
          trip.tripDate,
          trip.title,
          trip.location ?? "",
          trip.hours,
          trip.subjectTag ?? "",
          trip.notes ?? "",
        ]),
      ),
    });

    entries.push({
      name: "05-activities-and-service.csv",
      data: activitiesServiceCsv(
        packet.activities.items.map((item) => ({
          activityDate: item.activityDate,
          studentName,
          activity: item.activity,
          category: item.category,
          organization: item.organization,
          positionRole: item.positionRole,
          gradeLevel: item.gradeLevel,
          hours: item.hours,
          verified: item.verified,
          supervisorName: item.supervisorName,
          supervisorContact: item.supervisorContact,
          includeOnTranscript: item.includeOnTranscript,
          notes: item.notes,
        })),
      ),
    });

    entries.push({
      name: "06-honors-and-awards.csv",
      data: formatCsv(
        [
          "Award Date",
          "Title",
          "Organization",
          "Level",
          "Grade Level",
          "Include On Transcript",
          "Notes",
        ],
        packet.honors.map((honor) => [
          honor.awardDate ?? "",
          honor.title,
          honor.organization ?? "",
          honorLevelLabel(honor.level),
          honor.gradeLevel ?? "",
          honor.includeOnTranscript ? "Yes" : "No",
          honor.notes ?? "",
        ]),
      ),
    });
  }

  if (sectionSet.has("portfolio")) {
    entries.push({
      name: "07-portfolio-index.csv",
      data: formatCsv(
        [
          "Date",
          "Title",
          "Category",
          "Course",
          "Description",
          "Attachment URL",
          "Attachment Name",
          "ZIP File Path",
        ],
        includedSamples.map((sample) => [
          sample.sampleDate,
          sample.title,
          sample.category,
          sample.courseTitle ?? "",
          sample.description ?? "",
          sample.attachmentUrl ?? "",
          sample.attachmentName ?? "",
          sampleZipPathById.get(sample.id) ?? "",
        ]),
      ),
    });

    for (const fileEntry of sampleFileEntries) {
      entries.push(fileEntry);
    }
  }

  const zipBytes = createZipArchive(entries);
  const filename = buildPacketZipFilename(studentName, schoolYearLabel);

  return new NextResponse(Buffer.from(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
