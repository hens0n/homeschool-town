import { NextResponse } from "next/server";
import {
  buildIcsForUser,
  resolveUserByCalendarFeedToken,
} from "@/server/calendar-feed";

type Props = { params: Promise<{ token: string }> };

export async function GET(_request: Request, { params }: Props) {
  const { token } = await params;
  const user = await resolveUserByCalendarFeedToken(token);
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { body, filename } = await buildIcsForUser({
    userId: user.id,
    role: user.role,
    userName: user.name,
  });

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}
