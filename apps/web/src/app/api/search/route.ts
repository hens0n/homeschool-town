import { NextRequest, NextResponse } from "next/server";
import { readSession } from "@/auth/session";
import { runGlobalSearch } from "@/server/search";

export async function GET(request: NextRequest) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sp = request.nextUrl.searchParams;
  const q = sp.get("q") ?? "";
  const student = sp.get("student");
  const data = await runGlobalSearch(session.userId, q, student);

  return NextResponse.json(data);
}
