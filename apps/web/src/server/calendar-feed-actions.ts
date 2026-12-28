"use server";

import { requireSession } from "@/auth/session";
import {
  revokeCalendarFeedToken,
  rotateCalendarFeedToken,
} from "@/server/calendar-feed";
import { revalidateCalendarSurfaces } from "@/server/revalidate";

export async function generateOrRotateCalendarFeedAction(): Promise<{
  token: string;
}> {
  const session = await requireSession();
  const token = await rotateCalendarFeedToken(session.userId);
  revalidateCalendarSurfaces();
  return { token };
}

export async function revokeCalendarFeedAction(): Promise<void> {
  const session = await requireSession();
  await revokeCalendarFeedToken(session.userId);
  revalidateCalendarSurfaces();
}
