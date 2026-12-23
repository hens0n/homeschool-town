"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { skipTakingForParent } from "@/server/skip-taking";

const takingIdSchema = z.string().uuid();

export async function skipTakingAction(takingId: string): Promise<void> {
  const session = await requireParent();
  const parsed = takingIdSchema.safeParse(takingId);
  if (!parsed.success) return;

  await skipTakingForParent(session.userId, parsed.data);
  revalidatePath("/gradebook");
  revalidatePath("/assignments");
}
