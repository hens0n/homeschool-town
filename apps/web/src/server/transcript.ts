import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  extracurricularLogs,
  gradeLines,
  highSchoolPlannedCourses,
  highSchoolPlans,
  lessonSchedules,
  lessons,
  questions,
  studentHonors,
} from "@/db/schema";
import {
  isHonorsLevel,
  isPlanGradeLevel,
  isSubjectAreaKey,
} from "@/domain/high-school-planner";
import {
  computeServiceHoursProgress,
  groupActivitiesForTranscript,
  isHonorLevel,
  type GroupedTranscriptActivitiesSummary,
  type HonorLevel,
  type TranscriptActivityEntry,
} from "@/domain/transcript-activities";
import { resolveStudentEffectiveCourses } from "@/server/course-enrollments";
import { loadStudentCourseStatsMap } from "@/server/high-school-planner";
import { desc } from "drizzle-orm";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  inferWeightCategory,
  parseWeightCategories,
  type CourseGradeSettings,
  type GradeScore,
} from "@/domain/gradebook";
import {
  computeFourYearTranscriptSummary,
  computeTranscriptSummary,
  type FourYearTranscriptSummary,
  type TranscriptSummary,
} from "@/domain/transcript";
import { asc } from "drizzle-orm";
import { getHouseholdStudentProfile } from "@/server/profile";

export type TranscriptHonorItem = {
  id: string;
  title: string;
  organization: string | null;
  level: HonorLevel;
  awardDate: string | null;
  gradeLevel: number | null;
  notes: string | null;
};

export type TranscriptPageData = {
  schoolName: string;
  studentName: string;
  studentEmail: string;
  startDate: string;
  endDate: string;
  summary: TranscriptSummary;
  activitiesSummary: GroupedTranscriptActivitiesSummary;
  honors: TranscriptHonorItem[];
};

export async function getTranscriptDataForParent(
  parentUserId: string,
  input: {
    studentId: string;
    schoolName: string;
    startDate: string;
    endDate: string;
  },
): Promise<TranscriptPageData | null> {
  const student = await getHouseholdStudentProfile(
    parentUserId,
    input.studentId,
  );
  if (!student) return null;

  const effectiveEntries = await resolveStudentEffectiveCourses(student.id);
  const studentCourses = effectiveEntries
    .map((entry) => ({
      id: entry.courseId,
      title: entry.courseTitle,
      enrollmentId: entry.enrollmentId,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));

  if (studentCourses.length === 0) {
    const [emptyActs, emptyHonors] = await Promise.all([
      db
        .select()
        .from(extracurricularLogs)
        .where(
          and(
            eq(extracurricularLogs.studentUserId, student.id),
            eq(extracurricularLogs.includeOnTranscript, true),
          ),
        )
        .orderBy(desc(extracurricularLogs.activityDate)),
      db
        .select()
        .from(studentHonors)
        .where(
          and(
            eq(studentHonors.studentUserId, student.id),
            eq(studentHonors.includeOnTranscript, true),
          ),
        )
        .orderBy(desc(studentHonors.gradeLevel), desc(studentHonors.awardDate)),
    ]);

    return {
      schoolName: input.schoolName,
      studentName: student.name,
      studentEmail: student.email,
      startDate: input.startDate,
      endDate: input.endDate,
      summary: computeTranscriptSummary([]),
      activitiesSummary: groupActivitiesForTranscript(
        emptyActs.filter(
          (a) =>
            a.activityDate >= input.startDate &&
            a.activityDate <= input.endDate,
        ),
      ),
      honors: emptyHonors
        .filter(
          (h) =>
            h.awardDate == null ||
            (h.awardDate >= input.startDate && h.awardDate <= input.endDate),
        )
        .map((h) => ({
          id: h.id,
          title: h.title,
          organization: h.organization,
          level: isHonorLevel(h.level) ? h.level : "local",
          awardDate: h.awardDate,
          gradeLevel: h.gradeLevel,
          notes: h.notes,
        })),
    };
  }

  const courseIds = studentCourses.map((c) => c.id);
  const enrollmentIds = studentCourses
    .map((c) => c.enrollmentId)
    .filter((id): id is string => id !== null);

  const settingsRows = await db
    .select({
      courseId: courseGradeSettings.courseId,
      credits: courseGradeSettings.credits,
      gradeScale: courseGradeSettings.gradeScale,
      useGradeWeights: courseGradeSettings.useGradeWeights,
      weightCategoriesJson: courseGradeSettings.weightCategoriesJson,
    })
    .from(courseGradeSettings)
    .where(inArray(courseGradeSettings.courseId, courseIds));

  const settingsByCourse = new Map<
    string,
    Pick<
      CourseGradeSettings,
      "credits" | "gradeScale" | "useGradeWeights" | "weightCategories"
    >
  >();
  for (const row of settingsRows) {
    settingsByCourse.set(row.courseId, {
      credits: row.credits,
      gradeScale: row.gradeScale,
      useGradeWeights: row.useGradeWeights,
      weightCategories: parseWeightCategories(row.weightCategoriesJson),
    });
  }

  const takingRows = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignments.id,
      lessonId: assignments.lessonId,
      title: assignments.title,
      weightCategory: assignments.weightCategory,
      courseId: assignments.courseId,
      dueDate: lessons.dueDate,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
    .where(
      and(
        inArray(assignments.courseId, courseIds),
        eq(assignmentTakings.studentUserId, student.id),
        eq(assignmentTakings.graded, true),
      ),
    );

  const scheduledDueByLesson = new Map<string, string | null>();
  if (enrollmentIds.length > 0 && takingRows.length > 0) {
    const lessonIds = [
      ...new Set(
        takingRows
          .map((row) => row.lessonId)
          .filter((id): id is string => id !== null),
      ),
    ];
    if (lessonIds.length > 0) {
      const schedRows = await db
        .select({
          lessonId: lessonSchedules.lessonId,
          dueDate: lessonSchedules.dueDate,
        })
        .from(lessonSchedules)
        .where(
          and(
            inArray(lessonSchedules.enrollmentId, enrollmentIds),
            inArray(lessonSchedules.lessonId, lessonIds),
          ),
        );
      for (const s of schedRows) {
        scheduledDueByLesson.set(s.lessonId, s.dueDate);
      }
    }
  }

  const inRangeTakings = takingRows.filter((row) => {
    const effectiveDue =
      row.lessonId && scheduledDueByLesson.has(row.lessonId)
        ? scheduledDueByLesson.get(row.lessonId) ?? null
        : row.dueDate;
    return (
      effectiveDue == null ||
      (effectiveDue >= input.startDate && effectiveDue <= input.endDate)
    );
  });

  const scoresByCourse = new Map<string, GradeScore[]>();

  if (inRangeTakings.length > 0) {
    const assignmentIds = [
      ...new Set(inRangeTakings.map((row) => row.assignmentId)),
    ];
    const takingIds = inRangeTakings.map((row) => row.takingId);

    const [questionRows, gradeRows] = await Promise.all([
      db
        .select({
          assignmentId: questions.assignmentId,
          pointsPossible: questions.pointsPossible,
        })
        .from(questions)
        .where(inArray(questions.assignmentId, assignmentIds)),
      db
        .select({
          takingId: gradeLines.takingId,
          pointsEarned: gradeLines.pointsEarned,
        })
        .from(gradeLines)
        .where(inArray(gradeLines.takingId, takingIds)),
    ]);

    const possibleByAssignment = new Map<string, number>();
    for (const q of questionRows) {
      possibleByAssignment.set(
        q.assignmentId,
        (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
      );
    }

    const earnedByTaking = new Map<string, number>();
    for (const g of gradeRows) {
      earnedByTaking.set(
        g.takingId,
        (earnedByTaking.get(g.takingId) ?? 0) + g.pointsEarned,
      );
    }

    for (const row of inRangeTakings) {
      const courseSettings = settingsByCourse.get(row.courseId);
      const categories =
        courseSettings?.weightCategories ??
        DEFAULT_COURSE_GRADE_SETTINGS.weightCategories;
      const list = scoresByCourse.get(row.courseId) ?? [];
      list.push({
        earned: earnedByTaking.get(row.takingId) ?? 0,
        possible: possibleByAssignment.get(row.assignmentId) ?? 0,
        category:
          row.weightCategory ?? inferWeightCategory(row.title, categories),
      });
      scoresByCourse.set(row.courseId, list);
    }
  }

  const summary = computeTranscriptSummary(
    studentCourses.map((course) => {
      const courseSettings = settingsByCourse.get(course.id);
      return {
        id: course.id,
        title: course.title,
        credits:
          courseSettings?.credits ?? DEFAULT_COURSE_GRADE_SETTINGS.credits,
        gradeScale:
          courseSettings?.gradeScale ??
          DEFAULT_COURSE_GRADE_SETTINGS.gradeScale,
        gradePercent: computeCurrentGrade(
          scoresByCourse.get(course.id) ?? [],
          {
            useGradeWeights:
              courseSettings?.useGradeWeights ??
              DEFAULT_COURSE_GRADE_SETTINGS.useGradeWeights,
            weightCategories:
              courseSettings?.weightCategories ??
              DEFAULT_COURSE_GRADE_SETTINGS.weightCategories,
          },
        ),
      };
    }),
  );

  const [activityRows, honorRows] = await Promise.all([
    db
      .select()
      .from(extracurricularLogs)
      .where(
        and(
          eq(extracurricularLogs.studentUserId, student.id),
          eq(extracurricularLogs.includeOnTranscript, true),
        ),
      )
      .orderBy(desc(extracurricularLogs.activityDate)),
    db
      .select()
      .from(studentHonors)
      .where(
        and(
          eq(studentHonors.studentUserId, student.id),
          eq(studentHonors.includeOnTranscript, true),
        ),
      )
      .orderBy(desc(studentHonors.gradeLevel), desc(studentHonors.awardDate)),
  ]);

  const inRangeActivities = activityRows.filter(
    (a) => a.activityDate >= input.startDate && a.activityDate <= input.endDate,
  );
  const inRangeHonors: TranscriptHonorItem[] = honorRows
    .filter(
      (h) =>
        h.awardDate == null ||
        (h.awardDate >= input.startDate && h.awardDate <= input.endDate),
    )
    .map((h) => ({
      id: h.id,
      title: h.title,
      organization: h.organization,
      level: isHonorLevel(h.level) ? h.level : "local",
      awardDate: h.awardDate,
      gradeLevel: h.gradeLevel,
      notes: h.notes,
    }));

  return {
    schoolName: input.schoolName,
    studentName: student.name,
    studentEmail: student.email,
    startDate: input.startDate,
    endDate: input.endDate,
    summary,
    activitiesSummary: groupActivitiesForTranscript(inRangeActivities),
    honors: inRangeHonors,
  };
}

export type FourYearTranscriptPageData = {
  schoolName: string;
  studentName: string;
  studentEmail: string;
  trackName: string;
  graduationYear: number | null;
  summary: FourYearTranscriptSummary;
  activitiesSummary: GroupedTranscriptActivitiesSummary;
  serviceProgress: ReturnType<typeof computeServiceHoursProgress>;
  honors: TranscriptHonorItem[];
};

export async function getFourYearTranscriptDataForParent(
  parentUserId: string,
  input: {
    studentId: string;
    schoolName: string;
  },
): Promise<FourYearTranscriptPageData | null> {
  const student = await getHouseholdStudentProfile(
    parentUserId,
    input.studentId,
  );
  if (!student) return null;

  const [planRows, activityRows, honorRows] = await Promise.all([
    db
      .select()
      .from(highSchoolPlans)
      .where(eq(highSchoolPlans.studentUserId, student.id))
      .limit(1),
    db
      .select()
      .from(extracurricularLogs)
      .where(
        and(
          eq(extracurricularLogs.studentUserId, student.id),
          eq(extracurricularLogs.includeOnTranscript, true),
        ),
      )
      .orderBy(desc(extracurricularLogs.activityDate)),
    db
      .select()
      .from(studentHonors)
      .where(
        and(
          eq(studentHonors.studentUserId, student.id),
          eq(studentHonors.includeOnTranscript, true),
        ),
      )
      .orderBy(desc(studentHonors.gradeLevel), desc(studentHonors.awardDate)),
  ]);
  const planRow = planRows[0];
  const activitiesSummary = groupActivitiesForTranscript(activityRows);
  const serviceProgress = computeServiceHoursProgress({
    loggedHours: activitiesSummary.totalVolunteerHours,
    verifiedHours: activitiesSummary.verifiedVolunteerHours,
    targetHours: planRow?.serviceHoursTarget ?? null,
  });
  const honors: TranscriptHonorItem[] = honorRows.map((h) => ({
    id: h.id,
    title: h.title,
    organization: h.organization,
    level: isHonorLevel(h.level) ? h.level : "local",
    awardDate: h.awardDate,
    gradeLevel: h.gradeLevel,
    notes: h.notes,
  }));

  if (!planRow) {
    return {
      schoolName: input.schoolName,
      studentName: student.name,
      studentEmail: student.email,
      trackName: "High School Plan",
      graduationYear: null,
      summary: computeFourYearTranscriptSummary([]),
      activitiesSummary,
      serviceProgress,
      honors,
    };
  }

  const [plannedRows, statsMap] = await Promise.all([
    db
      .select()
      .from(highSchoolPlannedCourses)
      .where(eq(highSchoolPlannedCourses.planId, planRow.id))
      .orderBy(
        asc(highSchoolPlannedCourses.gradeLevel),
        asc(highSchoolPlannedCourses.sortOrder),
        asc(highSchoolPlannedCourses.title),
      ),
    loadStudentCourseStatsMap(student.id),
  ]);

  const linkedCourseIds = [
    ...new Set(
      plannedRows
        .map((r) => r.courseId)
        .filter((id): id is string => id !== null),
    ),
  ];

  const scaleByCourse = new Map<string, string>();
  if (linkedCourseIds.length > 0) {
    const scaleRows = await db
      .select({
        courseId: courseGradeSettings.courseId,
        gradeScale: courseGradeSettings.gradeScale,
      })
      .from(courseGradeSettings)
      .where(inArray(courseGradeSettings.courseId, linkedCourseIds));
    for (const s of scaleRows) {
      scaleByCourse.set(s.courseId, s.gradeScale);
    }
  }

  const summary = computeFourYearTranscriptSummary(
    plannedRows.map((row) => {
      const linked = row.courseId ? statsMap.get(row.courseId) : undefined;
      return {
        id: row.id,
        title: row.title,
        subjectArea: isSubjectAreaKey(row.subjectArea)
          ? row.subjectArea
          : "electives",
        gradeLevel: isPlanGradeLevel(row.gradeLevel) ? row.gradeLevel : 9,
        credits: row.credits,
        honorsLevel: isHonorsLevel(row.honorsLevel)
          ? row.honorsLevel
          : "standard",
        status: row.status,
        gradePercent: linked?.gradePercent ?? null,
        gradeScale: row.courseId
          ? scaleByCourse.get(row.courseId)
          : undefined,
      };
    }),
  );

  return {
    schoolName: input.schoolName,
    studentName: student.name,
    studentEmail: student.email,
    trackName: planRow.trackName,
    graduationYear: planRow.graduationYear,
    summary,
    activitiesSummary,
    serviceProgress,
    honors,
  };
}

export type ServiceVerificationLogData = {
  schoolName: string;
  studentName: string;
  studentEmail: string;
  graduationYear: number | null;
  sessions: TranscriptActivityEntry[];
  activitiesSummary: GroupedTranscriptActivitiesSummary;
  serviceProgress: ReturnType<typeof computeServiceHoursProgress>;
};

export async function getServiceVerificationLogDataForParent(
  parentUserId: string,
  input: { studentId: string; schoolName: string },
): Promise<ServiceVerificationLogData | null> {
  const student = await getHouseholdStudentProfile(
    parentUserId,
    input.studentId,
  );
  if (!student) return null;

  const [planRows, sessionRows] = await Promise.all([
    db
      .select({
        graduationYear: highSchoolPlans.graduationYear,
        serviceHoursTarget: highSchoolPlans.serviceHoursTarget,
      })
      .from(highSchoolPlans)
      .where(eq(highSchoolPlans.studentUserId, student.id))
      .limit(1),
    db
      .select()
      .from(extracurricularLogs)
      .where(
        and(
          eq(extracurricularLogs.studentUserId, student.id),
          eq(extracurricularLogs.category, "volunteer"),
        ),
      )
      .orderBy(asc(extracurricularLogs.activityDate)),
  ]);

  const activitiesSummary = groupActivitiesForTranscript(sessionRows);
  const serviceProgress = computeServiceHoursProgress({
    loggedHours: activitiesSummary.totalVolunteerHours,
    verifiedHours: activitiesSummary.verifiedVolunteerHours,
    targetHours: planRows[0]?.serviceHoursTarget ?? null,
  });

  return {
    schoolName: input.schoolName,
    studentName: student.name,
    studentEmail: student.email,
    graduationYear: planRows[0]?.graduationYear ?? null,
    sessions: sessionRows,
    activitiesSummary,
    serviceProgress,
  };
}
