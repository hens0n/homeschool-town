"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { unskipTakingForParent } from "@/server/unskip-taking";

const takingIdSchema = z.string().uuid();

export async function unskipTakingAction(takingId: string): Promise<void> {
  const session = await requireParent();
  const parsed = takingIdSchema.safeParse(takingId);
  if (!parsed.success) return;

  await unskipTakingForParent(session.userId, parsed.data);
  revalidatePath("/gradebook");
  revalidatePath("/assignments");
}
