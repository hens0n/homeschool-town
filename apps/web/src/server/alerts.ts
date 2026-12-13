import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { dismissedAlerts } from "@/db/schema";
import {
  buildParentAlerts,
  countLateLessons,
  type ParentAlert,
} from "@/domain/alerts";
import { formatISODate } from "@/domain/calendar";
import { listTakingsForParent } from "@/server/assignments";
import { listCoursesForParent, listLessonsForCourse } from "@/server/courses";
import { listHouseholdStudents } from "@/server/profile";

export async function listAlertsForParent(
  parentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<ParentAlert[]> {
  const students = await listHouseholdStudents(parentUserId);
  if (students.length === 0) return [];

  const counts = await Promise.all(
    students.map(async (student) => {
      const [ready, courses] = await Promise.all([
        listTakingsForParent(parentUserId, "ready_for_review", student.id),
        listCoursesForParent(parentUserId, student.id),
      ]);
      const lessonLists = await Promise.all(
        courses.map((course) => listLessonsForCourse(parentUserId, course.id)),
      );
      const lateLessonCount = lessonLists.reduce(
        (sum, lessons) => sum + countLateLessons(lessons, todayISO),
        0,
      );

      return {
        studentId: student.id,
        studentName: student.name,
        readyForReviewCount: ready.length,
        lateLessonCount,
      };
    }),
  );

  const dismissedRows = await db
    .select({ alertKey: dismissedAlerts.alertKey })
    .from(dismissedAlerts)
    .where(eq(dismissedAlerts.userId, parentUserId));
  const dismissedKeys = new Set(dismissedRows.map((r) => r.alertKey));

  return buildParentAlerts(counts).filter((a) => !dismissedKeys.has(a.id));
}
