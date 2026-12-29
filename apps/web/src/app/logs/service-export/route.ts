import { NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { sanitizeCsvFilename } from "@/domain/csv";
import { parseStudentFilter } from "@/domain/student-filter";
import { activitiesServiceCsv } from "@/domain/transcript-activities";
import { listServiceCsvRowsForUser } from "@/server/logs";
import { resolveStudentFilter } from "@/server/profile";

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const onlyVolunteer = url.searchParams.get("scope") === "volunteer";
  const studentId =
    session.role === "parent"
      ? await resolveStudentFilter(
          session.userId,
          parseStudentFilter(url.searchParams.get("student") ?? undefined),
        )
      : session.userId;

  const rows = await listServiceCsvRowsForUser(session.userId, {
    studentId,
    onlyVolunteer,
  });

  const body = activitiesServiceCsv(rows);
  const baseName = onlyVolunteer
    ? "community-service-hours"
    : "activities-and-service-log";
  const filename = sanitizeCsvFilename(baseName);

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
