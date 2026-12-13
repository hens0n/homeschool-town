"use server";

import { requireParent } from "@/auth/session";
import { grantRetakeForParent } from "@/server/grant-retake";

export async function grantRetakeAction(
  takingId: string,
): Promise<{ ok: true; newTakingId: string } | { ok: false; error: string }> {
  const session = await requireParent();
  return grantRetakeForParent(session.userId, takingId);
}
