import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { readSession } from "@/auth/session";
import { db } from "@/db/client";
import { portfolioSamples } from "@/db/schema";
import { loadUserContext } from "@/server/auth-context";

type Props = { params: Promise<{ sampleId: string }> };

export async function GET(_request: Request, { params }: Props) {
  const session = await readSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const user = await loadUserContext(session.userId);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sampleId } = await params;
  const parsed = z.string().uuid().safeParse(sampleId);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid sampleId" }, { status: 400 });
  }

  const [row] = await db
    .select({
      attachmentName: portfolioSamples.attachmentName,
      attachmentMimeType: portfolioSamples.attachmentMimeType,
      attachmentData: portfolioSamples.attachmentData,
      studentUserId: portfolioSamples.studentUserId,
    })
    .from(portfolioSamples)
    .where(
      and(
        eq(portfolioSamples.id, parsed.data),
        eq(portfolioSamples.householdId, user.householdId),
      ),
    )
    .limit(1);

  if (
    !row ||
    !row.attachmentData ||
    !row.attachmentMimeType ||
    (user.role === "student" && row.studentUserId !== user.id)
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const safeName = (row.attachmentName ?? "sample")
    .replaceAll(/[^a-zA-Z0-9._-]+/g, "_")
    .slice(0, 120);
  const bytes = Buffer.from(row.attachmentData, "base64");

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": row.attachmentMimeType,
      "Content-Disposition": `inline; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
