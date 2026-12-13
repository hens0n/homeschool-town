"use server";

import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { unskipTakingForParent } from "@/server/unskip-taking";

export async function unskipTakingAction(takingId: string): Promise<void> {
  const session = await requireParent();
  await unskipTakingForParent(session.userId, takingId);
  revalidatePath("/gradebook");
  revalidatePath("/assignments");
}
