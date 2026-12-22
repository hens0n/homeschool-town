"use server";

import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { grantRetakeForParent } from "@/server/grant-retake";

export async function grantRetakeAction(
  takingId: string,
): Promise<{ ok: true; newTakingId: string } | { ok: false; error: string }> {
  const session = await requireParent();
  const result = await grantRetakeForParent(session.userId, takingId);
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
