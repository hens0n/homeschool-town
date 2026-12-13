"use server";

import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { skipTakingForParent } from "@/server/skip-taking";

export async function skipTakingAction(takingId: string): Promise<void> {
  const session = await requireParent();
  await skipTakingForParent(session.userId, takingId);
  revalidatePath("/gradebook");
  revalidatePath("/assignments");
}
