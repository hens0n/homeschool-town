import { NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { buildIcsForUser } from "@/server/calendar-feed";
import { getSessionUser, resolveStudentFilter } from "@/server/profile";
import { parseStudentFilter } from "@/domain/student-filter";

export async function GET(request: Request) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await getSessionUser(session.userId);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const from = url.searchParams.get("from") ?? undefined;
  const to = url.searchParams.get("to") ?? undefined;
  const includeSkipped = url.searchParams.get("skipped") === "1";
  const studentParam = url.searchParams.get("student") ?? undefined;

  const studentUserId =
    session.role === "parent"
      ? await resolveStudentFilter(
          session.userId,
          parseStudentFilter(studentParam),
        )
      : null;

  const { body, filename } = await buildIcsForUser({
    userId: session.userId,
    role: session.role,
    userName: user.name,
    from,
    to,
    studentUserId,
    includeSkipped,
  });

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
