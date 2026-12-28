"use server";

import { z } from "zod";
import { requireSession } from "@/auth/session";
import { db } from "@/db/client";
import { dismissedAlerts } from "@/db/schema";
import { revalidateAlertSurfaces } from "@/server/revalidate";

const alertKeySchema = z.string().trim().min(1).max(200);

export async function dismissAlertAction(alertKey: string): Promise<void> {
  const session = await requireSession();
  const parsed = alertKeySchema.safeParse(alertKey);
  if (!parsed.success) return;

  await db
    .insert(dismissedAlerts)
    .values({
      userId: session.userId,
      alertKey: parsed.data,
    })
    .onConflictDoNothing({
      target: [dismissedAlerts.userId, dismissedAlerts.alertKey],
    });

  revalidateAlertSurfaces();
}
