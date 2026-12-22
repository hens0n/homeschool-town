"use server";

import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { dismissedAlerts } from "@/db/schema";

export async function dismissAlertAction(alertKey: string): Promise<void> {
  const session = await requireParent();
  const key = alertKey.trim();
  if (!key) return;

  await db
    .insert(dismissedAlerts)
    .values({
      userId: session.userId,
      alertKey: key,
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
