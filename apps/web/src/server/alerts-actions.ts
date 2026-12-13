"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { dismissedAlerts } from "@/db/schema";

export async function dismissAlertAction(alertKey: string): Promise<void> {
  const session = await requireParent();
  const key = alertKey.trim();
  if (!key) return;

  const [existing] = await db
    .select({ id: dismissedAlerts.id })
    .from(dismissedAlerts)
    .where(
      and(
        eq(dismissedAlerts.userId, session.userId),
        eq(dismissedAlerts.alertKey, key),
      ),
    )
    .limit(1);

  if (!existing) {
    await db.insert(dismissedAlerts).values({
      userId: session.userId,
      alertKey: key,
    });
  }

  revalidatePath("/alerts");
  revalidatePath("/dashboard");
  revalidatePath("/assignments");
  revalidatePath("/courses");
  revalidatePath("/calendar");
}
