import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  extracurricularLogs,
  fieldTrips,
  highSchoolPlans,
  households,
  readingLogs,
  studentHonors,
} from "@/db/schema";
import {
  isExtracurricularCategory,
  summarizeReadingLogs,
  type ExtracurricularCategory,
} from "@/domain/records";
import {
  isHonorLevel,
  roundHours,
  type HonorLevel,
  type ServiceCsvRowInput,
} from "@/domain/transcript-activities";
import { loadUserContext } from "@/server/auth-context";
import { listHouseholdStudents } from "@/server/profile";

export type ActivityLogDto = {
  id: string;
  studentUserId: string;
  studentName: string;
  activity: string;
  category: ExtracurricularCategory;
  organization: string | null;
  positionRole: string | null;
  gradeLevel: number | null;
  supervisorName: string | null;
  supervisorContact: string | null;
  verified: boolean;
  includeOnTranscript: boolean;
  activityDate: string;
  hours: number;
  notes: string | null;
};

export type StudentHonorDto = {
  id: string;
  studentUserId: string;
  studentName: string;
  title: string;
  organization: string | null;
  level: HonorLevel;
  awardDate: string | null;
  gradeLevel: number | null;
  notes: string | null;
  includeOnTranscript: boolean;
};

export async function getLogsWorkspaceData(
  userId: string,
  preferredStudentId?: string | null,
) {
  const user = await loadUserContext(userId);
  if (!user) {
    return {
      role: "student" as const,
      householdName: "Homeschool Academy",
      students: [] as Array<{ id: string; name: string }>,
      reading: [],
      readingSummary: { totalBooks: 0, totalPages: 0, totalHours: 0 },
      trips: [],
      activities: [] as ActivityLogDto[],
      honors: [] as StudentHonorDto[],
      activitySummary: {
        totalHours: 0,
        volunteerHours: 0,
        verifiedVolunteerHours: 0,
        serviceHoursTarget: null as number | null,
      },
    };
  }

  const [householdRows, students] = await Promise.all([
    db
      .select({ name: households.name })
      .from(households)
      .where(eq(households.id, user.householdId))
      .limit(1),
    user.role === "parent"
      ? listHouseholdStudents(userId)
      : Promise.resolve([{ id: user.id, name: "Me" }]),
  ]);

  const nameById = new Map(students.map((s) => [s.id, s.name]));
  const filterStudentId =
    user.role === "student" ? user.id : (preferredStudentId ?? null);

  const [readingRows, tripRows, activityRows, honorRows, planRows] =
    await Promise.all([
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
      db
        .select()
        .from(studentHonors)
        .where(
          filterStudentId
            ? and(
                eq(studentHonors.householdId, user.householdId),
                eq(studentHonors.studentUserId, filterStudentId),
              )
            : eq(studentHonors.householdId, user.householdId),
        )
        .orderBy(desc(studentHonors.gradeLevel), desc(studentHonors.awardDate), desc(studentHonors.createdAt)),
      filterStudentId
        ? db
            .select({ serviceHoursTarget: highSchoolPlans.serviceHoursTarget })
            .from(highSchoolPlans)
            .where(eq(highSchoolPlans.studentUserId, filterStudentId))
            .limit(1)
        : Promise.resolve([]),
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

  const activities: ActivityLogDto[] = activityRows.map((a) => ({
    id: a.id,
    studentUserId: a.studentUserId,
    studentName: nameById.get(a.studentUserId) ?? "Student",
    activity: a.activity,
    category: isExtracurricularCategory(a.category) ? a.category : "other",
    organization: a.organization,
    positionRole: a.positionRole,
    gradeLevel: a.gradeLevel,
    supervisorName: a.supervisorName,
    supervisorContact: a.supervisorContact,
    verified: a.verified,
    includeOnTranscript: a.includeOnTranscript,
    activityDate: a.activityDate,
    hours: a.hours,
    notes: a.notes,
  }));

  const honors: StudentHonorDto[] = honorRows.map((h) => ({
    id: h.id,
    studentUserId: h.studentUserId,
    studentName: nameById.get(h.studentUserId) ?? "Student",
    title: h.title,
    organization: h.organization,
    level: isHonorLevel(h.level) ? h.level : "local",
    awardDate: h.awardDate,
    gradeLevel: h.gradeLevel,
    notes: h.notes,
    includeOnTranscript: h.includeOnTranscript,
  }));

  let totalHours = 0;
  let volunteerHours = 0;
  let verifiedVolunteerHours = 0;
  for (const a of activities) {
    const hrs = Number.isFinite(a.hours) && a.hours > 0 ? a.hours : 0;
    totalHours += hrs;
    if (a.category === "volunteer") {
      volunteerHours += hrs;
      if (a.verified) verifiedVolunteerHours += hrs;
    }
  }

  return {
    role: user.role,
    householdName: householdRows[0]?.name ?? "Homeschool Academy",
    students,
    reading,
    readingSummary: summarizeReadingLogs(reading),
    trips,
    activities,
    honors,
    activitySummary: {
      totalHours: roundHours(totalHours),
      volunteerHours: roundHours(volunteerHours),
      verifiedVolunteerHours: roundHours(verifiedVolunteerHours),
      serviceHoursTarget: planRows[0]?.serviceHoursTarget ?? null,
    },
  };
}

export async function getActivityTotalsForStudent(
  studentUserId: string,
): Promise<{
  volunteerHours: number;
  verifiedVolunteerHours: number;
  totalActivityHours: number;
  honorsCount: number;
}> {
  const [rows, honorRows] = await Promise.all([
    db
      .select({
        category: extracurricularLogs.category,
        hours: extracurricularLogs.hours,
        verified: extracurricularLogs.verified,
        includeOnTranscript: extracurricularLogs.includeOnTranscript,
      })
      .from(extracurricularLogs)
      .where(eq(extracurricularLogs.studentUserId, studentUserId)),
    db
      .select({ includeOnTranscript: studentHonors.includeOnTranscript })
      .from(studentHonors)
      .where(eq(studentHonors.studentUserId, studentUserId)),
  ]);

  let volunteerHours = 0;
  let verifiedVolunteerHours = 0;
  let totalActivityHours = 0;
  for (const r of rows) {
    const hrs = Number.isFinite(r.hours) && r.hours > 0 ? r.hours : 0;
    totalActivityHours += hrs;
    if (r.category === "volunteer") {
      volunteerHours += hrs;
      if (r.verified) verifiedVolunteerHours += hrs;
    }
  }

  return {
    volunteerHours: roundHours(volunteerHours),
    verifiedVolunteerHours: roundHours(verifiedVolunteerHours),
    totalActivityHours: roundHours(totalActivityHours),
    honorsCount: honorRows.length,
  };
}

export async function getVolunteerHoursForStudent(
  studentUserId: string,
): Promise<number> {
  const totals = await getActivityTotalsForStudent(studentUserId);
  return totals.volunteerHours;
}

export async function listServiceCsvRowsForUser(
  userId: string,
  options: { studentId?: string | null; onlyVolunteer?: boolean } = {},
): Promise<ServiceCsvRowInput[]> {
  const data = await getLogsWorkspaceData(userId, options.studentId);
  return data.activities
    .filter((a) => !options.onlyVolunteer || a.category === "volunteer")
    .map((a) => ({
      activityDate: a.activityDate,
      studentName: a.studentName,
      activity: a.activity,
      category: a.category,
      organization: a.organization,
      positionRole: a.positionRole,
      gradeLevel: a.gradeLevel,
      hours: a.hours,
      verified: a.verified,
      supervisorName: a.supervisorName,
      supervisorContact: a.supervisorContact,
      includeOnTranscript: a.includeOnTranscript,
      notes: a.notes,
    }));
}
