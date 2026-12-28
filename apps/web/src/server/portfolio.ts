import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  extracurricularLogs,
  fieldTrips,
  portfolioSamples,
  readingLogs,
  schoolYears,
} from "@/db/schema";
import { householdIdForParent } from "@/server/auth-context";
import { listHouseholdStudents } from "@/server/profile";

export async function getPortfolioWorkspaceData(
  parentUserId: string,
  options: { studentId?: string | null; schoolYearId?: string | null } = {},
) {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) {
    return {
      students: [],
      schoolYears: [],
      courses: [],
      samples: [],
      gradedAssessments: [],
      reading: [],
      trips: [],
      activities: [],
    };
  }

  const [students, yearRows, courseRows] = await Promise.all([
    listHouseholdStudents(parentUserId),
    db
      .select({ id: schoolYears.id, name: schoolYears.name })
      .from(schoolYears)
      .where(eq(schoolYears.householdId, householdId))
      .orderBy(desc(schoolYears.startDate)),
    db
      .select({ id: courses.id, title: courses.title })
      .from(courses)
      .where(eq(courses.householdId, householdId)),
  ]);

  const studentNameById = new Map(students.map((s) => [s.id, s.name]));
  const courseTitleById = new Map(courseRows.map((c) => [c.id, c.title]));
  const yearNameById = new Map(yearRows.map((y) => [y.id, y.name]));

  const sampleConditions = [eq(portfolioSamples.householdId, householdId)];
  if (options.studentId) {
    sampleConditions.push(eq(portfolioSamples.studentUserId, options.studentId));
  }
  if (options.schoolYearId) {
    sampleConditions.push(
      eq(portfolioSamples.schoolYearId, options.schoolYearId),
    );
  }

  const [sampleRows, gradedRows, readingRows, tripRows, activityRows] =
    await Promise.all([
      db
        .select({
          id: portfolioSamples.id,
          studentUserId: portfolioSamples.studentUserId,
          schoolYearId: portfolioSamples.schoolYearId,
          courseId: portfolioSamples.courseId,
          title: portfolioSamples.title,
          category: portfolioSamples.category,
          sampleDate: portfolioSamples.sampleDate,
          description: portfolioSamples.description,
          attachmentUrl: portfolioSamples.attachmentUrl,
          attachmentName: portfolioSamples.attachmentName,
          attachmentMimeType: portfolioSamples.attachmentMimeType,
        })
        .from(portfolioSamples)
        .where(and(...sampleConditions))
        .orderBy(desc(portfolioSamples.sampleDate)),
      db
        .select({
          takingId: assignmentTakings.id,
          studentUserId: assignmentTakings.studentUserId,
          title: assignments.title,
          courseTitle: courses.title,
          completedDate: assignmentTakings.completedDate,
        })
        .from(assignmentTakings)
        .innerJoin(
          assignments,
          eq(assignmentTakings.assignmentId, assignments.id),
        )
        .innerJoin(courses, eq(assignments.courseId, courses.id))
        .where(
          options.studentId
            ? and(
                eq(courses.householdId, householdId),
                eq(assignmentTakings.studentUserId, options.studentId),
                eq(assignmentTakings.graded, true),
              )
            : and(
                eq(courses.householdId, householdId),
                eq(assignmentTakings.graded, true),
              ),
        )
        .orderBy(desc(assignmentTakings.completedDate))
        .limit(30),
      db
        .select({
          id: readingLogs.id,
          studentUserId: readingLogs.studentUserId,
          title: readingLogs.title,
          author: readingLogs.author,
          pages: readingLogs.pages,
          dateFinished: readingLogs.dateFinished,
        })
        .from(readingLogs)
        .where(
          options.studentId
            ? and(
                eq(readingLogs.householdId, householdId),
                eq(readingLogs.studentUserId, options.studentId),
              )
            : eq(readingLogs.householdId, householdId),
        )
        .orderBy(desc(readingLogs.dateFinished))
        .limit(30),
      db
        .select({
          id: fieldTrips.id,
          title: fieldTrips.title,
          location: fieldTrips.location,
          tripDate: fieldTrips.tripDate,
          hours: fieldTrips.hours,
        })
        .from(fieldTrips)
        .where(eq(fieldTrips.householdId, householdId))
        .orderBy(desc(fieldTrips.tripDate))
        .limit(20),
      db
        .select({
          id: extracurricularLogs.id,
          activity: extracurricularLogs.activity,
          category: extracurricularLogs.category,
          activityDate: extracurricularLogs.activityDate,
          hours: extracurricularLogs.hours,
        })
        .from(extracurricularLogs)
        .where(
          options.studentId
            ? and(
                eq(extracurricularLogs.householdId, householdId),
                eq(extracurricularLogs.studentUserId, options.studentId),
              )
            : eq(extracurricularLogs.householdId, householdId),
        )
        .orderBy(desc(extracurricularLogs.activityDate))
        .limit(20),
    ]);

  return {
    students,
    schoolYears: yearRows,
    courses: courseRows,
    samples: sampleRows.map((s) => ({
      ...s,
      studentName: studentNameById.get(s.studentUserId) ?? "Student",
      courseTitle: s.courseId ? (courseTitleById.get(s.courseId) ?? null) : null,
      schoolYearName: s.schoolYearId
        ? (yearNameById.get(s.schoolYearId) ?? null)
        : null,
      hasUploadedFile: Boolean(s.attachmentMimeType && s.attachmentName),
    })),
    gradedAssessments: gradedRows.map((g) => ({
      ...g,
      studentName: studentNameById.get(g.studentUserId) ?? "Student",
    })),
    reading: readingRows,
    trips: tripRows,
    activities: activityRows,
  };
}
