import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  extracurricularLogs,
  fieldTrips,
  readingLogs,
} from "@/db/schema";
import {
  isExtracurricularCategory,
  summarizeActivityHours,
  summarizeReadingLogs,
} from "@/domain/records";
import { loadUserContext } from "@/server/auth-context";
import { listHouseholdStudents } from "@/server/profile";

export async function getLogsWorkspaceData(
  userId: string,
  preferredStudentId?: string | null,
) {
  const user = await loadUserContext(userId);
  if (!user) {
    return {
      role: "student" as const,
      students: [] as Array<{ id: string; name: string }>,
      reading: [],
      readingSummary: { totalBooks: 0, totalPages: 0, totalHours: 0 },
      trips: [],
      activities: [],
      activitySummary: { totalHours: 0, volunteerHours: 0 },
    };
  }

  const students =
    user.role === "parent"
      ? await listHouseholdStudents(userId)
      : [{ id: user.id, name: "Me" }];
  const nameById = new Map(students.map((s) => [s.id, s.name]));
  const filterStudentId =
    user.role === "student" ? user.id : (preferredStudentId ?? null);

  const [readingRows, tripRows, activityRows] = await Promise.all([
    db
      .select()
      .from(readingLogs)
      .where(
        filterStudentId
          ? and(
              eq(readingLogs.householdId, user.householdId),
              eq(readingLogs.studentUserId, filterStudentId),
            )
          : eq(readingLogs.householdId, user.householdId),
      )
      .orderBy(desc(readingLogs.dateFinished), desc(readingLogs.createdAt)),
    db
      .select()
      .from(fieldTrips)
      .where(eq(fieldTrips.householdId, user.householdId))
      .orderBy(desc(fieldTrips.tripDate), desc(fieldTrips.createdAt)),
    db
      .select()
      .from(extracurricularLogs)
      .where(
        filterStudentId
          ? and(
              eq(extracurricularLogs.householdId, user.householdId),
              eq(extracurricularLogs.studentUserId, filterStudentId),
            )
          : eq(extracurricularLogs.householdId, user.householdId),
      )
      .orderBy(
        desc(extracurricularLogs.activityDate),
        desc(extracurricularLogs.createdAt),
      ),
  ]);

  const reading = readingRows.map((r) => ({
    id: r.id,
    studentUserId: r.studentUserId,
    studentName: nameById.get(r.studentUserId) ?? "Student",
    title: r.title,
    author: r.author,
    pages: r.pages,
    minutesRead: r.minutesRead,
    dateFinished: r.dateFinished,
    rating: r.rating,
    notes: r.notes,
  }));

  const trips = tripRows
    .filter(
      (t) =>
        !filterStudentId ||
        t.studentUserId == null ||
        t.studentUserId === filterStudentId,
    )
    .map((t) => ({
      id: t.id,
      studentUserId: t.studentUserId,
      studentName: t.studentUserId
        ? (nameById.get(t.studentUserId) ?? "Student")
        : "Whole Household",
      title: t.title,
      location: t.location,
      tripDate: t.tripDate,
      hours: t.hours,
      subjectTag: t.subjectTag,
      notes: t.notes,
    }));

  const activities = activityRows.map((a) => ({
    id: a.id,
    studentUserId: a.studentUserId,
    studentName: nameById.get(a.studentUserId) ?? "Student",
    activity: a.activity,
    category: isExtracurricularCategory(a.category) ? a.category : "other",
    activityDate: a.activityDate,
    hours: a.hours,
    notes: a.notes,
  }));

  return {
    role: user.role,
    students,
    reading,
    readingSummary: summarizeReadingLogs(reading),
    trips,
    activities,
    activitySummary: summarizeActivityHours(activities),
  };
}

export async function getVolunteerHoursForStudent(
  studentUserId: string,
): Promise<number> {
  const rows = await db
    .select({
      category: extracurricularLogs.category,
      hours: extracurricularLogs.hours,
    })
    .from(extracurricularLogs)
    .where(eq(extracurricularLogs.studentUserId, studentUserId));
  return summarizeActivityHours(rows).volunteerHours;
}
