import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { formatISODate } from "@/domain/calendar";
import {
  computeReportRange,
  parseReportMonth,
  parseReportRangeMode,
} from "@/domain/reports";
import { parseStudentFilter } from "@/domain/student-filter";
import { resolveStudentFilter } from "@/server/profile";
import { getParentDateRangeReport } from "@/server/reports";

function csvCell(value: string | number): string {
  const s = String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: NextRequest) {
  const session = await readSession();
  if (!session || session.role !== "parent") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const todayISO = formatISODate(new Date());
  const rangeMode = parseReportRangeMode(sp.get("range"));
  const month = parseReportMonth(sp.get("month"), todayISO);
  const range = computeReportRange({
    mode: rangeMode,
    month,
    date: sp.get("date"),
    from: sp.get("from"),
    to: sp.get("to"),
    todayISO,
  });

  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(sp.get("student") ?? undefined),
  );

  const report = await getParentDateRangeReport(
    session.userId,
    range.from,
    range.to,
    studentId,
  );

  const lines: string[] = [
    ["Section", "Title", "Course", "Student", "Date", "Status / Detail"]
      .map(csvCell)
      .join(","),
    ...report.lessons.map((l) =>
      [
        "Lesson",
        l.title,
        l.courseTitle,
        l.studentName,
        l.dueDate,
        `${l.progressPercent}%`,
      ]
        .map(csvCell)
        .join(","),
    ),
    ...report.assignments.map((a) =>
      [
        "Assignment",
        a.title,
        a.courseTitle,
        a.studentName,
        a.dueDate,
        a.gradeLabel,
      ]
        .map(csvCell)
        .join(","),
    ),
    ...report.videos.map((v) =>
      [
        "Video",
        v.videoTitle,
        v.courseTitle,
        v.studentName,
        v.dueDate,
        `${v.watchCount} watches · ${v.highestCompletionPct}%`,
      ]
        .map(csvCell)
        .join(","),
    ),
  ];

  const body = `\uFEFF${lines.join("\r\n")}\r\n`;
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="report-${range.from}-to-${range.to}.csv"`,
    },
  });
}
