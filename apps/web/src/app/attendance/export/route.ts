import { NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { attendanceCsv } from "@/domain/attendance";
import { sanitizeCsvFilename } from "@/domain/csv";
import { parseStudentFilter } from "@/domain/student-filter";
import { listAttendanceCsvRows } from "@/server/attendance";
import { resolveStudentFilter } from "@/server/profile";

export async function GET(request: Request) {
  const session = await readSession();
  if (!session || session.role !== "parent") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;
  const studentId = await resolveStudentFilter(
    session.userId,
    parseStudentFilter(url.searchParams.get("student") ?? undefined),
  );

  const rows = await listAttendanceCsvRows(session.userId, {
    studentId,
    from: from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : undefined,
    to: to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : undefined,
  });

  const body = attendanceCsv(rows);
  const filename = `${sanitizeCsvFilename("attendance-compliance")}.csv`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
