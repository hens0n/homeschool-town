import { NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { formatNotesCsv } from "@/domain/notes";
import { listNotesForUser } from "@/server/notes";

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const courseId = url.searchParams.get("courseId") || null;
  const items = await listNotesForUser(session.userId, courseId);
  const csv = formatNotesCsv(items);

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="notes.csv"',
    },
  });
}
