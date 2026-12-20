import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  gradeLines,
  lessonSchedules,
  lessons,
  questions,
} from "@/db/schema";
import { resolveStudentEffectiveCourses } from "@/server/course-enrollments";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  inferWeightCategory,
  parseWeightCategories,
  type CourseGradeSettings,
  type GradeScore,
} from "@/domain/gradebook";
import {
  computeTranscriptSummary,
  type TranscriptSummary,
} from "@/domain/transcript";
import { getHouseholdStudentProfile } from "@/server/profile";

export type TranscriptPageData = {
  schoolName: string;
  studentName: string;
  studentEmail: string;
  startDate: string;
  endDate: string;
  summary: TranscriptSummary;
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
    return {
      schoolName: input.schoolName,
      studentName: student.name,
      studentEmail: student.email,
      startDate: input.startDate,
      endDate: input.endDate,
      summary: computeTranscriptSummary([]),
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

  return {
    schoolName: input.schoolName,
    studentName: student.name,
    studentEmail: student.email,
    startDate: input.startDate,
    endDate: input.endDate,
    summary,
  };
}
