"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { grantRetakeForParent } from "@/server/grant-retake";

const takingIdSchema = z.string().uuid();

export async function grantRetakeAction(
  takingId: string,
): Promise<{ ok: true; newTakingId: string } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = takingIdSchema.safeParse(takingId);
  if (!parsed.success) {
    return { ok: false, error: "Taking not found" };
  }

  const result = await grantRetakeForParent(session.userId, parsed.data);
  if (result.ok) {
    revalidatePath("/assignments");
    revalidatePath("/student/assignments");
    revalidatePath("/gradebook");
    revalidatePath("/student/gradebook");
    revalidatePath("/dashboard");
    revalidatePath("/student/dashboard");
    revalidatePath("/alerts");
  }
  return result;
}
