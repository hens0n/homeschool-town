import { NextResponse } from "next/server";
import { z } from "zod";
import { readSession } from "@/auth/session";
import { formatNotesCsv } from "@/domain/notes";
import { listNotesForUser } from "@/server/notes";

const courseIdSchema = z.string().uuid();

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const rawCourseId = url.searchParams.get("courseId");
  let courseId: string | null = null;
  if (rawCourseId) {
    const parsed = courseIdSchema.safeParse(rawCourseId);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid courseId" }, { status: 400 });
    }
    courseId = parsed.data;
  }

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
