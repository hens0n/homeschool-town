import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { courses, lessonHelpRequests, lessons, users } from "@/db/schema";
import { householdIdForParent } from "@/server/auth-context";

export type ParentHelpRequestDto = {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string | null;
  courseTitle: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  message: string;
  createdAtISO: string;
  href: string;
};

export type StudentHelpRequestDto = {
  id: string;
  courseTitle: string | null;
  lessonTitle: string | null;
  message: string;
  status: string;
  parentReply: string | null;
  createdAtISO: string;
};

export async function listOpenHelpRequestsForParent(
  parentUserId: string,
  studentId?: string | null,
): Promise<ParentHelpRequestDto[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const conditions = [
    eq(lessonHelpRequests.householdId, householdId),
    eq(lessonHelpRequests.status, "open"),
  ];
  if (studentId) {
    conditions.push(eq(lessonHelpRequests.studentUserId, studentId));
  }

  const rows = await db
    .select({
      id: lessonHelpRequests.id,
      studentId: lessonHelpRequests.studentUserId,
      studentName: users.name,
      courseId: lessonHelpRequests.courseId,
      courseTitle: courses.title,
      lessonId: lessonHelpRequests.lessonId,
      lessonTitle: lessons.title,
      message: lessonHelpRequests.message,
      createdAt: lessonHelpRequests.createdAt,
    })
    .from(lessonHelpRequests)
    .innerJoin(users, eq(lessonHelpRequests.studentUserId, users.id))
    .leftJoin(courses, eq(lessonHelpRequests.courseId, courses.id))
    .leftJoin(lessons, eq(lessonHelpRequests.lessonId, lessons.id))
    .where(and(...conditions))
    .orderBy(desc(lessonHelpRequests.createdAt))
    .limit(20);

  return rows.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.studentName,
    courseId: r.courseId,
    courseTitle: r.courseTitle,
    lessonId: r.lessonId,
    lessonTitle: r.lessonTitle,
    message: r.message,
    createdAtISO: r.createdAt.toISOString().slice(0, 10),
    href:
      r.courseId && r.lessonId
        ? `/courses/${r.courseId}/${r.lessonId}`
        : "/dashboard",
  }));
}

export async function listRecentHelpRequestsForStudent(
  studentUserId: string,
): Promise<StudentHelpRequestDto[]> {
  const rows = await db
    .select({
      id: lessonHelpRequests.id,
      courseTitle: courses.title,
      lessonTitle: lessons.title,
      message: lessonHelpRequests.message,
      status: lessonHelpRequests.status,
      parentReply: lessonHelpRequests.parentReply,
      createdAt: lessonHelpRequests.createdAt,
    })
    .from(lessonHelpRequests)
    .leftJoin(courses, eq(lessonHelpRequests.courseId, courses.id))
    .leftJoin(lessons, eq(lessonHelpRequests.lessonId, lessons.id))
    .where(eq(lessonHelpRequests.studentUserId, studentUserId))
    .orderBy(desc(lessonHelpRequests.createdAt))
    .limit(8);

  return rows.map((r) => ({
    id: r.id,
    courseTitle: r.courseTitle,
    lessonTitle: r.lessonTitle,
    message: r.message,
    status: r.status,
    parentReply: r.parentReply,
    createdAtISO: r.createdAt.toISOString().slice(0, 10),
  }));
}
