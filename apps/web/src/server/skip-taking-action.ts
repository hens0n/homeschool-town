"use server";

import { z } from "zod";
import { requireParent } from "@/auth/session";
import { revalidateGradingSurfaces } from "@/server/revalidate";
import { skipTakingForParent } from "@/server/skip-taking";

const takingIdSchema = z.string().uuid();

export async function skipTakingAction(takingId: string): Promise<void> {
  const session = await requireParent();
  const parsed = takingIdSchema.safeParse(takingId);
  if (!parsed.success) return;

  await skipTakingForParent(session.userId, parsed.data);
  revalidateGradingSurfaces();
}
