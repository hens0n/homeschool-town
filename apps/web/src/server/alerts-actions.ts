"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { dismissedAlerts } from "@/db/schema";

const alertKeySchema = z.string().trim().min(1).max(200);

export async function dismissAlertAction(alertKey: string): Promise<void> {
  const session = await requireParent();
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

  revalidatePath("/alerts");
  revalidatePath("/dashboard");
  revalidatePath("/assignments");
  revalidatePath("/courses");
  revalidatePath("/calendar");
}
