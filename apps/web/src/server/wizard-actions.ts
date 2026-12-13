"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import { households } from "@/db/schema";
import { parseColorTheme, parseFontSize } from "@/domain/settings";
import { getSessionUser } from "@/server/profile";
import { upsertUserSettings } from "@/server/settings";

export async function finishWizardAction(input: {
  householdName: string;
  schoolYearLabel: string;
  fontSize: string;
  colorTheme: string;
  timeTracking: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const user = await getSessionUser(session.userId);
  if (!user) return { ok: false, error: "User not found" };

  const householdName = input.householdName.trim();
  if (!householdName) {
    return { ok: false, error: "Household name is required" };
  }

  await db
    .update(households)
    .set({
      name: householdName,
      schoolYearLabel: input.schoolYearLabel.trim() || null,
      wizardCompletedAt: new Date(),
    })
    .where(eq(households.id, user.householdId));

  await upsertUserSettings(session.userId, {
    fontSize: parseFontSize(input.fontSize),
    colorTheme: parseColorTheme(input.colorTheme),
    timeTracking: Boolean(input.timeTracking),
  });

  revalidatePath("/", "layout");
  revalidatePath("/wizard");
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true };
}
