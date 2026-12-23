"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { households } from "@/db/schema";
import { parseColorTheme, parseFontSize } from "@/domain/settings";
import { getSessionUser } from "@/server/profile";
import { upsertUserSettings } from "@/server/settings";

const finishWizardSchema = z.object({
  householdName: z.string().trim().min(1, "Household name is required").max(120),
  schoolYearLabel: z.string().trim().max(80),
  fontSize: z.string().max(32),
  colorTheme: z.string().max(64),
  timeTracking: z.boolean(),
});

export async function finishWizardAction(input: {
  householdName: string;
  schoolYearLabel: string;
  fontSize: string;
  colorTheme: string;
  timeTracking: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = finishWizardSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid setup details",
    };
  }

  const user = await getSessionUser(session.userId);
  if (!user) return { ok: false, error: "User not found" };

  await db
    .update(households)
    .set({
      name: parsed.data.householdName,
      schoolYearLabel: parsed.data.schoolYearLabel || null,
      wizardCompletedAt: new Date(),
    })
    .where(eq(households.id, user.householdId));

  await upsertUserSettings(session.userId, {
    fontSize: parseFontSize(parsed.data.fontSize),
    colorTheme: parseColorTheme(parsed.data.colorTheme),
    timeTracking: parsed.data.timeTracking,
  });

  revalidatePath("/", "layout");
  revalidatePath("/wizard");
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true };
}
