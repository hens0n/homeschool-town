import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { addDays, filterCalendarChips, formatISODate } from "@/domain/calendar";
import { buildIcsCalendar, sanitizeIcsFilename, type IcsEventItem } from "@/domain/ics";
import {
  listCalendarEvents,
  listCalendarEventsForStudent,
  listCalendarLessons,
  listCalendarLessonsForStudent,
} from "@/server/calendar";

function defaultRollingWindow(): { from: string; to: string } {
  const now = new Date();
  return {
    from: formatISODate(addDays(now, -90)),
    to: formatISODate(addDays(now, 365)),
  };
}

export async function getCalendarFeedToken(
  userId: string,
): Promise<string | null> {
  const [row] = await db
    .select({ token: users.calendarFeedToken })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.token ?? null;
}

export async function rotateCalendarFeedToken(userId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db
    .update(users)
    .set({ calendarFeedToken: token })
    .where(eq(users.id, userId));
  return token;
}

export async function revokeCalendarFeedToken(userId: string): Promise<void> {
  await db
    .update(users)
    .set({ calendarFeedToken: null })
    .where(eq(users.id, userId));
}

export async function resolveUserByCalendarFeedToken(token: string): Promise<{
  id: string;
  role: "parent" | "student";
  name: string;
} | null> {
  if (!token || token.length < 16 || token.length > 128) return null;
  const [row] = await db
    .select({
      id: users.id,
      role: users.role,
      name: users.name,
    })
    .from(users)
    .where(eq(users.calendarFeedToken, token))
    .limit(1);
  return row ?? null;
}

export async function buildIcsForUser(input: {
  userId: string;
  role: "parent" | "student";
  userName: string;
  from?: string;
  to?: string;
  studentUserId?: string | null;
  includeSkipped?: boolean;
}): Promise<{ body: string; filename: string }> {
  const window = defaultRollingWindow();
  const from =
    input.from && /^\d{4}-\d{2}-\d{2}$/.test(input.from)
      ? input.from
      : window.from;
  const to =
    input.to && /^\d{4}-\d{2}-\d{2}$/.test(input.to) ? input.to : window.to;

  const [rawLessons, events] =
    input.role === "parent"
      ? await Promise.all([
          listCalendarLessons(input.userId, from, to, input.studentUserId),
          listCalendarEvents(input.userId, from, to, input.studentUserId),
        ])
      : await Promise.all([
          listCalendarLessonsForStudent(input.userId, from, to),
          listCalendarEventsForStudent(input.userId, from, to),
        ]);

  const lessons = filterCalendarChips(rawLessons, Boolean(input.includeSkipped));
  const items: IcsEventItem[] = [];

  for (const lesson of lessons) {
    items.push({
      uid: `lesson-${lesson.id}-${lesson.dueDate}@homeschool-town`,
      title: `${lesson.courseTitle}: ${lesson.title}`,
      date: lesson.dueDate,
      description: lesson.dueLabel
        ? `Course: ${lesson.courseTitle}\n${lesson.dueLabel}`
        : `Course: ${lesson.courseTitle}`,
      categories: "Lesson",
    });
  }

  for (const event of events) {
    items.push({
      uid: `event-${event.id}@homeschool-town`,
      title: event.title,
      date: event.eventDate,
      categories: "Event",
    });
  }

  const calendarName =
    input.role === "parent"
      ? `Homeschool Town (${input.userName})`
      : `Homeschool Town — ${input.userName}`;

  return {
    body: buildIcsCalendar({ calendarName, events: items }),
    filename: sanitizeIcsFilename(calendarName),
  };
}
