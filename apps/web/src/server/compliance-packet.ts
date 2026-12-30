import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  attendanceRecords,
  courses,
  extracurricularLogs,
  fieldTrips,
  households,
  portfolioSamples,
  readingLogs,
  schoolYears,
  studentHonors,
} from "@/db/schema";
import {
  isAttendanceStatus,
  summarizeAttendance,
  type AttendanceStatus,
  type AttendanceSummary,
} from "@/domain/attendance";
import {
  getCompliancePreset,
  type CompliancePreset,
  type PacketSectionCounts,
} from "@/domain/compliance-packet";
import {
  summarizeActivityHours,
  summarizeReadingLogs,
} from "@/domain/records";
import type { TranscriptCourseRow } from "@/domain/transcript";
import { isHonorLevel, type HonorLevel } from "@/domain/transcript-activities";
import { isUuid } from "@/domain/uuid";
import { householdIdForParent } from "@/server/auth-context";
import {
  listHouseholdStudents,
  resolveStudentFilter,
  type HouseholdStudent,
} from "@/server/profile";
import {
  getFourYearTranscriptDataForParent,
  getTranscriptDataForParent,
} from "@/server/transcript";

export type CompliancePacketHouseholdDto = {
  id: string;
  name: string;
  accountNumber: string;
  schoolYearLabel: string | null;
};

export type CompliancePacketSchoolYearDto = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

export type CompliancePacketAttendanceDto = {
  id: string;
  recordDate: string;
  status: AttendanceStatus;
  instructionalMinutes: number;
  notes: string | null;
};

export type CompliancePacketReadingDto = {
  id: string;
  title: string;
  author: string | null;
  pages: number;
  minutesRead: number;
  dateFinished: string;
  rating: number | null;
  notes: string | null;
};

export type CompliancePacketTripDto = {
  id: string;
  title: string;
  location: string | null;
  tripDate: string;
  hours: number;
  subjectTag: string | null;
  notes: string | null;
};

export type CompliancePacketActivityDto = {
  id: string;
  activity: string;
  category: string;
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

export type CompliancePacketHonorDto = {
  id: string;
  title: string;
  organization: string | null;
  level: HonorLevel;
  awardDate: string | null;
  gradeLevel: number | null;
  notes: string | null;
  includeOnTranscript: boolean;
};

export type CompliancePacketSampleDto = {
  id: string;
  title: string;
  category: string;
  sampleDate: string;
  courseTitle: string | null;
  description: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentMimeType: string | null;
  hasUploadedFile: boolean;
  attachmentData?: string | null;
};

export type CompliancePacketData = {
  household: CompliancePacketHouseholdDto | null;
  students: HouseholdStudent[];
  selectedStudent: HouseholdStudent | null;
  schoolYears: CompliancePacketSchoolYearDto[];
  selectedSchoolYear: CompliancePacketSchoolYearDto | null;
  preset: CompliancePreset;
  targetDays: number;
  attendance: {
    summary: AttendanceSummary;
    records: CompliancePacketAttendanceDto[];
  };
  transcript: {
    courses: TranscriptCourseRow[];
    totalCreditsEarned: number;
    yearGpa: number | null;
    cumulativeUnweightedGpa: number | null;
    cumulativeWeightedGpa: number | null;
    graduationYear: number | null;
    trackName: string | null;
  };
  reading: {
    summary: {
      totalBooks: number;
      totalPages: number;
      totalHours: number;
    };
    logs: CompliancePacketReadingDto[];
  };
  trips: {
    totalHours: number;
    items: CompliancePacketTripDto[];
  };
  activities: {
    totalHours: number;
    volunteerHours: number;
    verifiedVolunteerHours: number;
    items: CompliancePacketActivityDto[];
  };
  honors: CompliancePacketHonorDto[];
  samples: CompliancePacketSampleDto[];
  counts: PacketSectionCounts;
  generatedAt: string;
};

function defaultAcademicYearBounds(): { startDate: string; endDate: string } {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-indexed; 7 = August
  if (month >= 7) {
    return { startDate: `${year}-08-01`, endDate: `${year + 1}-06-30` };
  }
  return { startDate: `${year - 1}-08-01`, endDate: `${year}-06-30` };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function buildEmptyPacketData(params: {
  household: CompliancePacketHouseholdDto | null;
  students: HouseholdStudent[];
  selectedStudent: HouseholdStudent | null;
  schoolYears: CompliancePacketSchoolYearDto[];
  selectedSchoolYear: CompliancePacketSchoolYearDto | null;
  preset: CompliancePreset;
  targetDays: number;
  generatedAt: string;
}): CompliancePacketData {
  const attendanceSummary = summarizeAttendance([], params.targetDays);
  return {
    household: params.household,
    students: params.students,
    selectedStudent: params.selectedStudent,
    schoolYears: params.schoolYears,
    selectedSchoolYear: params.selectedSchoolYear,
    preset: params.preset,
    targetDays: attendanceSummary.targetDays,
    attendance: {
      summary: attendanceSummary,
      records: [],
    },
    transcript: {
      courses: [],
      totalCreditsEarned: 0,
      yearGpa: null,
      cumulativeUnweightedGpa: null,
      cumulativeWeightedGpa: null,
      graduationYear: null,
      trackName: null,
    },
    reading: {
      summary: { totalBooks: 0, totalPages: 0, totalHours: 0 },
      logs: [],
    },
    trips: {
      totalHours: 0,
      items: [],
    },
    activities: {
      totalHours: 0,
      volunteerHours: 0,
      verifiedVolunteerHours: 0,
      items: [],
    },
    honors: [],
    samples: [],
    counts: {
      attendanceDays: 0,
      attendanceTargetDays: attendanceSummary.targetDays,
      instructionalHours: 0,
      transcriptCourseCount: 0,
      readingBooks: 0,
      readingPages: 0,
      tripCount: 0,
      tripHours: 0,
      activityCount: 0,
      verifiedServiceHours: 0,
      honorsCount: 0,
      selectedSampleCount: 0,
      uploadedSampleCount: 0,
      loiFiled: false,
      evaluationDone: false,
    },
    generatedAt: params.generatedAt,
  };
}

export async function getCompliancePacketData(
  parentUserId: string,
  options: {
    studentId?: string | null;
    schoolYearId?: string | null;
    presetId?: string | null;
    targetDays?: number | null;
    includeFileData?: boolean;
  } = {},
): Promise<CompliancePacketData> {
  const generatedAt = new Date().toISOString();
  const preset = getCompliancePreset(options.presetId);
  const targetDays =
    options.targetDays != null &&
    Number.isFinite(options.targetDays) &&
    options.targetDays > 0
      ? Math.round(options.targetDays)
      : preset.requiredDays;

  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) {
    return buildEmptyPacketData({
      household: null,
      students: [],
      selectedStudent: null,
      schoolYears: [],
      selectedSchoolYear: null,
      preset,
      targetDays,
      generatedAt,
    });
  }

  const [householdRows, students, yearRows] = await Promise.all([
    db
      .select({
        id: households.id,
        name: households.name,
        accountNumber: households.accountNumber,
        schoolYearLabel: households.schoolYearLabel,
      })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1),
    listHouseholdStudents(parentUserId),
    db
      .select({
        id: schoolYears.id,
        name: schoolYears.name,
        startDate: schoolYears.startDate,
        endDate: schoolYears.endDate,
        isActive: schoolYears.isActive,
      })
      .from(schoolYears)
      .where(eq(schoolYears.householdId, householdId))
      .orderBy(desc(schoolYears.isActive), desc(schoolYears.startDate)),
  ]);

  const household = householdRows[0] ?? null;

  let resolvedStudentId: string | null = null;
  if (options.studentId && isUuid(options.studentId)) {
    resolvedStudentId = await resolveStudentFilter(
      parentUserId,
      options.studentId,
    );
  }
  const selectedStudent =
    (resolvedStudentId
      ? students.find((s) => s.id === resolvedStudentId)
      : undefined) ??
    students[0] ??
    null;

  const selectedSchoolYear =
    (options.schoolYearId && isUuid(options.schoolYearId)
      ? yearRows.find((y) => y.id === options.schoolYearId)
      : undefined) ??
    yearRows.find((y) => y.isActive) ??
    yearRows[0] ??
    null;

  if (!selectedStudent) {
    return buildEmptyPacketData({
      household,
      students,
      selectedStudent: null,
      schoolYears: yearRows,
      selectedSchoolYear,
      preset,
      targetDays,
      generatedAt,
    });
  }

  const schoolName = household?.name ?? "Homeschool";
  const transcriptBounds = selectedSchoolYear
    ? {
        startDate: selectedSchoolYear.startDate,
        endDate: selectedSchoolYear.endDate,
      }
    : defaultAcademicYearBounds();

  const attendanceConditions = [
    eq(attendanceRecords.householdId, householdId),
    eq(attendanceRecords.studentUserId, selectedStudent.id),
  ];
  const readingConditions = [
    eq(readingLogs.householdId, householdId),
    eq(readingLogs.studentUserId, selectedStudent.id),
  ];
  const tripConditions = [
    eq(fieldTrips.householdId, householdId),
    or(
      eq(fieldTrips.studentUserId, selectedStudent.id),
      isNull(fieldTrips.studentUserId),
    ),
  ];
  const activityConditions = [
    eq(extracurricularLogs.householdId, householdId),
    eq(extracurricularLogs.studentUserId, selectedStudent.id),
  ];
  const honorConditions = [
    eq(studentHonors.householdId, householdId),
    eq(studentHonors.studentUserId, selectedStudent.id),
  ];
  const sampleConditions = [
    eq(portfolioSamples.householdId, householdId),
    eq(portfolioSamples.studentUserId, selectedStudent.id),
  ];

  if (selectedSchoolYear) {
    const { id: yearId, startDate, endDate } = selectedSchoolYear;
    attendanceConditions.push(
      gte(attendanceRecords.recordDate, startDate),
      lte(attendanceRecords.recordDate, endDate),
    );
    readingConditions.push(
      gte(readingLogs.dateFinished, startDate),
      lte(readingLogs.dateFinished, endDate),
    );
    tripConditions.push(
      gte(fieldTrips.tripDate, startDate),
      lte(fieldTrips.tripDate, endDate),
    );
    activityConditions.push(
      gte(extracurricularLogs.activityDate, startDate),
      lte(extracurricularLogs.activityDate, endDate),
    );
    const honorDateFilter = or(
      isNull(studentHonors.awardDate),
      and(
        gte(studentHonors.awardDate, startDate),
        lte(studentHonors.awardDate, endDate),
      ),
    );
    if (honorDateFilter) {
      honorConditions.push(honorDateFilter);
    }
    const sampleYearFilter = or(
      eq(portfolioSamples.schoolYearId, yearId),
      and(
        isNull(portfolioSamples.schoolYearId),
        gte(portfolioSamples.sampleDate, startDate),
        lte(portfolioSamples.sampleDate, endDate),
      ),
    );
    if (sampleYearFilter) {
      sampleConditions.push(sampleYearFilter);
    }
  }

  const samplesPromise: Promise<CompliancePacketSampleDto[]> =
    options.includeFileData
      ? db
          .select({
            id: portfolioSamples.id,
            title: portfolioSamples.title,
            category: portfolioSamples.category,
            sampleDate: portfolioSamples.sampleDate,
            courseTitle: courses.title,
            description: portfolioSamples.description,
            attachmentUrl: portfolioSamples.attachmentUrl,
            attachmentName: portfolioSamples.attachmentName,
            attachmentMimeType: portfolioSamples.attachmentMimeType,
            hasUploadedFile: sql<boolean>`(${portfolioSamples.attachmentData} is not null and ${portfolioSamples.attachmentData} <> '')`,
            attachmentData: portfolioSamples.attachmentData,
          })
          .from(portfolioSamples)
          .leftJoin(courses, eq(portfolioSamples.courseId, courses.id))
          .where(and(...sampleConditions))
          .orderBy(asc(portfolioSamples.sampleDate), asc(portfolioSamples.title))
          .then((rows) =>
            rows.map((row) => ({
              id: row.id,
              title: row.title,
              category: row.category,
              sampleDate: row.sampleDate,
              courseTitle: row.courseTitle ?? null,
              description: row.description,
              attachmentUrl: row.attachmentUrl,
              attachmentName: row.attachmentName,
              attachmentMimeType: row.attachmentMimeType,
              hasUploadedFile: Boolean(row.hasUploadedFile),
              attachmentData: row.attachmentData,
            })),
          )
      : db
          .select({
            id: portfolioSamples.id,
            title: portfolioSamples.title,
            category: portfolioSamples.category,
            sampleDate: portfolioSamples.sampleDate,
            courseTitle: courses.title,
            description: portfolioSamples.description,
            attachmentUrl: portfolioSamples.attachmentUrl,
            attachmentName: portfolioSamples.attachmentName,
            attachmentMimeType: portfolioSamples.attachmentMimeType,
            hasUploadedFile: sql<boolean>`(${portfolioSamples.attachmentData} is not null and ${portfolioSamples.attachmentData} <> '')`,
          })
          .from(portfolioSamples)
          .leftJoin(courses, eq(portfolioSamples.courseId, courses.id))
          .where(and(...sampleConditions))
          .orderBy(asc(portfolioSamples.sampleDate), asc(portfolioSamples.title))
          .then((rows) =>
            rows.map((row) => ({
              id: row.id,
              title: row.title,
              category: row.category,
              sampleDate: row.sampleDate,
              courseTitle: row.courseTitle ?? null,
              description: row.description,
              attachmentUrl: row.attachmentUrl,
              attachmentName: row.attachmentName,
              attachmentMimeType: row.attachmentMimeType,
              hasUploadedFile: Boolean(row.hasUploadedFile),
            })),
          );

  const [
    attendanceRows,
    readingRows,
    tripRows,
    activityRows,
    honorRows,
    samples,
    yearTranscript,
    fourYearTranscript,
  ] = await Promise.all([
    db
      .select({
        id: attendanceRecords.id,
        recordDate: attendanceRecords.recordDate,
        status: attendanceRecords.status,
        instructionalMinutes: attendanceRecords.instructionalMinutes,
        notes: attendanceRecords.notes,
      })
      .from(attendanceRecords)
      .where(and(...attendanceConditions))
      .orderBy(asc(attendanceRecords.recordDate)),
    db
      .select({
        id: readingLogs.id,
        title: readingLogs.title,
        author: readingLogs.author,
        pages: readingLogs.pages,
        minutesRead: readingLogs.minutesRead,
        dateFinished: readingLogs.dateFinished,
        rating: readingLogs.rating,
        notes: readingLogs.notes,
      })
      .from(readingLogs)
      .where(and(...readingConditions))
      .orderBy(asc(readingLogs.dateFinished), asc(readingLogs.title)),
    db
      .select({
        id: fieldTrips.id,
        title: fieldTrips.title,
        location: fieldTrips.location,
        tripDate: fieldTrips.tripDate,
        hours: fieldTrips.hours,
        subjectTag: fieldTrips.subjectTag,
        notes: fieldTrips.notes,
      })
      .from(fieldTrips)
      .where(and(...tripConditions))
      .orderBy(asc(fieldTrips.tripDate), asc(fieldTrips.title)),
    db
      .select({
        id: extracurricularLogs.id,
        activity: extracurricularLogs.activity,
        category: extracurricularLogs.category,
        organization: extracurricularLogs.organization,
        positionRole: extracurricularLogs.positionRole,
        gradeLevel: extracurricularLogs.gradeLevel,
        supervisorName: extracurricularLogs.supervisorName,
        supervisorContact: extracurricularLogs.supervisorContact,
        verified: extracurricularLogs.verified,
        includeOnTranscript: extracurricularLogs.includeOnTranscript,
        activityDate: extracurricularLogs.activityDate,
        hours: extracurricularLogs.hours,
        notes: extracurricularLogs.notes,
      })
      .from(extracurricularLogs)
      .where(and(...activityConditions))
      .orderBy(
        asc(extracurricularLogs.activityDate),
        asc(extracurricularLogs.activity),
      ),
    db
      .select({
        id: studentHonors.id,
        title: studentHonors.title,
        organization: studentHonors.organization,
        level: studentHonors.level,
        awardDate: studentHonors.awardDate,
        gradeLevel: studentHonors.gradeLevel,
        notes: studentHonors.notes,
        includeOnTranscript: studentHonors.includeOnTranscript,
      })
      .from(studentHonors)
      .where(and(...honorConditions))
      .orderBy(
        desc(studentHonors.gradeLevel),
        desc(studentHonors.awardDate),
        asc(studentHonors.title),
      ),
    samplesPromise,
    getTranscriptDataForParent(parentUserId, {
      studentId: selectedStudent.id,
      schoolName,
      startDate: transcriptBounds.startDate,
      endDate: transcriptBounds.endDate,
    }),
    getFourYearTranscriptDataForParent(parentUserId, {
      studentId: selectedStudent.id,
      schoolName,
    }).catch(() => null),
  ]);

  const mappedAttendance: CompliancePacketAttendanceDto[] = attendanceRows.map(
    (row) => ({
      id: row.id,
      recordDate: row.recordDate,
      status: isAttendanceStatus(row.status) ? row.status : "present",
      instructionalMinutes: row.instructionalMinutes,
      notes: row.notes,
    }),
  );

  const attendanceSummary = summarizeAttendance(mappedAttendance, targetDays);
  const readingSummary = summarizeReadingLogs(readingRows);
  const tripTotalHours = round2(
    tripRows.reduce(
      (sum, row) => sum + (Number.isFinite(row.hours) && row.hours > 0 ? row.hours : 0),
      0,
    ),
  );
  const activityTotals = summarizeActivityHours(activityRows);
  const verifiedVolunteerHours = round2(
    activityRows.reduce((sum, row) => {
      if (row.category !== "volunteer" || !row.verified) return sum;
      const hrs = Number.isFinite(row.hours) && row.hours > 0 ? row.hours : 0;
      return sum + hrs;
    }, 0),
  );

  const honors: CompliancePacketHonorDto[] = honorRows.map((row) => ({
    id: row.id,
    title: row.title,
    organization: row.organization,
    level: isHonorLevel(row.level) ? row.level : "local",
    awardDate: row.awardDate,
    gradeLevel: row.gradeLevel,
    notes: row.notes,
    includeOnTranscript: row.includeOnTranscript,
  }));

  const transcriptCourses = yearTranscript?.summary.courses ?? [];
  const uploadedSampleCount = samples.filter((s) => s.hasUploadedFile).length;

  return {
    household,
    students,
    selectedStudent,
    schoolYears: yearRows,
    selectedSchoolYear,
    preset,
    targetDays: attendanceSummary.targetDays,
    attendance: {
      summary: attendanceSummary,
      records: mappedAttendance,
    },
    transcript: {
      courses: transcriptCourses,
      totalCreditsEarned: yearTranscript?.summary.totalCreditsEarned ?? 0,
      yearGpa: yearTranscript?.summary.cumulativeGpa ?? null,
      cumulativeUnweightedGpa:
        fourYearTranscript?.summary.cumulativeUnweightedGpa ?? null,
      cumulativeWeightedGpa:
        fourYearTranscript?.summary.cumulativeWeightedGpa ?? null,
      graduationYear: fourYearTranscript?.graduationYear ?? null,
      trackName: fourYearTranscript?.trackName ?? null,
    },
    reading: {
      summary: readingSummary,
      logs: readingRows,
    },
    trips: {
      totalHours: tripTotalHours,
      items: tripRows,
    },
    activities: {
      totalHours: activityTotals.totalHours,
      volunteerHours: activityTotals.volunteerHours,
      verifiedVolunteerHours,
      items: activityRows,
    },
    honors,
    samples,
    counts: {
      attendanceDays: attendanceSummary.presentDays,
      attendanceTargetDays: attendanceSummary.targetDays,
      instructionalHours: attendanceSummary.totalHours,
      transcriptCourseCount: transcriptCourses.length,
      readingBooks: readingSummary.totalBooks,
      readingPages: readingSummary.totalPages,
      tripCount: tripRows.length,
      tripHours: tripTotalHours,
      activityCount: activityRows.length,
      verifiedServiceHours: verifiedVolunteerHours,
      honorsCount: honors.length,
      selectedSampleCount: samples.length,
      uploadedSampleCount,
      loiFiled: false,
      evaluationDone: false,
    },
    generatedAt,
  };
}
