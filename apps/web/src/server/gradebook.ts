import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  gradeLines,
  lessons,
  questions,
  users,
} from "@/db/schema";
import {
  loadScheduledDueDateMap,
  resolveHouseholdCourseStudents,
  resolveLessonDueDate,
  resolvePrimaryStudentForCourse,
  resolveStudentEffectiveCourses,
} from "@/server/course-enrollments";
import {
  displayGradebookTitle,
  gradebookEditLessonHref,
  gradebookLessonHref,
  isGradeableFlow,
  takingActionLabel,
} from "@/domain/assignments";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  inferWeightCategory,
  parseGradeDisplay,
  parseWeightCategories,
  type CourseGradeSettings,
  type GradeScore,
} from "@/domain/gradebook";

export type GradebookCourseCard = {
  id: string;
  title: string;
  studentName: string;
  currentGradePercent: number | null;
  gradeScale: string;
};

export type GradebookTakingRow = {
  id: string;
  assignmentId: string;
  title: string;
  category: string;
  dueDate: string | null;
  completedDate: string | null;
  status: string;
  graded: boolean;
  pointsEarned: number | null;
  pointsPossible: number | null;
  action?: { href: string; label: "Review" | "Grade" };
  editLessonHref?: string;
  lessonHref?: string;
};

function rowToCourseGradeSettings(
  row:
    | {
        credits: number;
        gradeScale: string;
        gradeDisplay: string;
        useGradeWeights: boolean;
        weightCategoriesJson: string | null;
      }
    | undefined,
): CourseGradeSettings {
  if (!row) {
    return {
      ...DEFAULT_COURSE_GRADE_SETTINGS,
      weightCategories: DEFAULT_COURSE_GRADE_SETTINGS.weightCategories.map(
        (c) => ({ ...c }),
      ),
    };
  }
  return {
    credits: row.credits,
    gradeScale: row.gradeScale,
    gradeDisplay: parseGradeDisplay(row.gradeDisplay),
    useGradeWeights: row.useGradeWeights,
    weightCategories: parseWeightCategories(row.weightCategoriesJson),
  };
}

async function loadCourseGradeSettingsMap(
  courseIds: string[],
): Promise<Map<string, CourseGradeSettings>> {
  const map = new Map<string, CourseGradeSettings>();
  if (courseIds.length === 0) return map;

  const rows = await db
    .select({
      courseId: courseGradeSettings.courseId,
      credits: courseGradeSettings.credits,
      gradeScale: courseGradeSettings.gradeScale,
      gradeDisplay: courseGradeSettings.gradeDisplay,
      useGradeWeights: courseGradeSettings.useGradeWeights,
      weightCategoriesJson: courseGradeSettings.weightCategoriesJson,
    })
    .from(courseGradeSettings)
    .where(inArray(courseGradeSettings.courseId, courseIds));

  for (const row of rows) {
    map.set(row.courseId, rowToCourseGradeSettings(row));
  }
  return map;
}

async function householdIdForParent(
  parentUserId: string,
): Promise<string | null> {
  const [parent] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  return parent?.householdId ?? null;
}

async function loadGradedScoresByCourseStudent(
  entries: ReadonlyArray<{ courseId: string; studentUserId: string }>,
  settingsMap: ReadonlyMap<string, CourseGradeSettings>,
): Promise<Map<string, GradeScore[]>> {
  const result = new Map<string, GradeScore[]>();
  if (entries.length === 0) return result;

  const courseIds = [...new Set(entries.map((e) => e.courseId))];
  const studentIds = [...new Set(entries.map((e) => e.studentUserId))];

  const rows = await db
    .select({
      id: assignmentTakings.id,
      assignmentId: assignments.id,
      courseId: assignments.courseId,
      studentUserId: assignmentTakings.studentUserId,
      title: assignments.title,
      weightCategory: assignments.weightCategory,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(
      and(
        inArray(assignments.courseId, courseIds),
        inArray(assignmentTakings.studentUserId, studentIds),
        eq(assignmentTakings.graded, true),
      ),
    );

  if (rows.length === 0) return result;

  const assignmentIds = [...new Set(rows.map((r) => r.assignmentId))];
  const takingIds = rows.map((r) => r.id);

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

  for (const row of rows) {
    const key = `${row.courseId}:${row.studentUserId}`;
    const settings =
      settingsMap.get(row.courseId) ?? rowToCourseGradeSettings(undefined);
    const list = result.get(key) ?? [];
    list.push({
      earned: earnedByTaking.get(row.id) ?? 0,
      possible: possibleByAssignment.get(row.assignmentId) ?? 0,
      category:
        row.weightCategory ??
        inferWeightCategory(row.title, settings.weightCategories),
    });
    result.set(key, list);
  }

  return result;
}

async function buildGradebookCourseCards(
  courseRows: ReadonlyArray<{
    courseId: string;
    courseTitle: string;
    studentUserId: string;
    studentName: string;
  }>,
): Promise<GradebookCourseCard[]> {
  if (courseRows.length === 0) return [];
  const settingsMap = await loadCourseGradeSettingsMap([
    ...new Set(courseRows.map((c) => c.courseId)),
  ]);
  const scoresMap = await loadGradedScoresByCourseStudent(
    courseRows,
    settingsMap,
  );

  return courseRows.map((row) => {
    const settings =
      settingsMap.get(row.courseId) ?? rowToCourseGradeSettings(undefined);
    const scores = scoresMap.get(`${row.courseId}:${row.studentUserId}`) ?? [];
    return {
      id: row.courseId,
      title: row.courseTitle,
      studentName: row.studentName,
      gradeScale: settings.gradeScale,
      currentGradePercent: computeCurrentGrade(scores, {
        useGradeWeights: settings.useGradeWeights,
        weightCategories: settings.weightCategories,
      }),
    };
  });
}

export async function listGradebookCourses(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<GradebookCourseCard[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const courseRows = await resolveHouseholdCourseStudents(householdId, {
    studentUserId,
  });

  return buildGradebookCourseCards(courseRows);
}

export async function getGradebookCourse(
  parentUserId: string,
  courseId: string,
): Promise<GradebookCourseCard | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const row = await resolvePrimaryStudentForCourse(householdId, courseId);
  if (!row) return null;

  const [card] = await buildGradebookCourseCards([row]);
  return card ?? null;
}

export async function listGradebookCoursesForStudent(
  studentUserId: string,
): Promise<GradebookCourseCard[]> {
  const courseRows = await resolveStudentEffectiveCourses(studentUserId);
  return buildGradebookCourseCards(courseRows);
}

export async function getGradebookCourseForStudent(
  studentUserId: string,
  courseId: string,
): Promise<GradebookCourseCard | null> {
  const [row] = await resolveStudentEffectiveCourses(studentUserId, [courseId]);
  if (!row) return null;

  const [card] = await buildGradebookCourseCards([row]);
  return card ?? null;
}

async function takingsForStudentCourse(
  courseId: string,
  studentUserId: string,
  includeActions: boolean,
): Promise<GradebookTakingRow[]> {
  const settingsMap = await loadCourseGradeSettingsMap([courseId]);
  const settings =
    settingsMap.get(courseId) ?? rowToCourseGradeSettings(undefined);

  const rows = await db
    .select({
      id: assignmentTakings.id,
      assignmentId: assignments.id,
      title: assignments.title,
      gradebookTitle: assignments.gradebookTitle,
      weightCategory: assignments.weightCategory,
      dueDate: lessons.dueDate,
      completedDate: assignmentTakings.completedDate,
      lessonId: assignments.lessonId,
      flow: assignments.flow,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .leftJoin(lessons, eq(assignments.lessonId, lessons.id))
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignmentTakings.studentUserId, studentUserId),
      ),
    );

  if (rows.length === 0) return [];

  const assignmentIds = [...new Set(rows.map((r) => r.assignmentId))];
  const takingIds = rows.map((r) => r.id);
  const lessonIds = rows
    .map((r) => r.lessonId)
    .filter((id): id is string => id !== null);

  const [questionRows, gradeRows, scheduledMap] = await Promise.all([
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
    loadScheduledDueDateMap(lessonIds, [studentUserId]),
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

  return rows.map((row) => {
    const item: GradebookTakingRow = {
      id: row.id,
      assignmentId: row.assignmentId,
      title: displayGradebookTitle(row.title, row.gradebookTitle),
      category:
        row.weightCategory ??
        inferWeightCategory(row.title, settings.weightCategories),
      dueDate: resolveLessonDueDate(
        row.lessonId,
        studentUserId,
        row.dueDate,
        scheduledMap,
      ),
      completedDate: row.completedDate,
      status: row.status,
      graded: row.graded,
      pointsEarned: row.graded ? (earnedByTaking.get(row.id) ?? 0) : null,
      pointsPossible: possibleByAssignment.get(row.assignmentId) ?? 0,
    };
    if (includeActions && isGradeableFlow(row.flow)) {
      item.action = {
        href: `/assessment/review/${row.id}`,
        label: takingActionLabel({ status: row.status, graded: row.graded }),
      };
    }
    if (includeActions) {
      const editLessonHref = gradebookEditLessonHref({
        courseId,
        lessonId: row.lessonId,
        status: row.status,
        graded: row.graded,
      });
      if (editLessonHref) item.editLessonHref = editLessonHref;
    } else {
      const lessonHref = gradebookLessonHref({
        courseId,
        lessonId: row.lessonId,
      });
      if (lessonHref) item.lessonHref = lessonHref;
    }
    return item;
  });
}

export async function listGradebookTakings(
  parentUserId: string,
  courseId: string,
): Promise<GradebookTakingRow[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const primary = await resolvePrimaryStudentForCourse(householdId, courseId);
  if (!primary) return [];

  return takingsForStudentCourse(courseId, primary.studentUserId, true);
}

export async function listGradebookTakingsForStudent(
  studentUserId: string,
  courseId: string,
): Promise<GradebookTakingRow[]> {
  const course = await getGradebookCourseForStudent(studentUserId, courseId);
  if (!course) return [];
  return takingsForStudentCourse(courseId, studentUserId, false);
}

export async function getCourseGradeSettings(
  parentUserId: string,
  courseId: string,
): Promise<CourseGradeSettings | null> {
  const course = await getGradebookCourse(parentUserId, courseId);
  if (!course) return null;

  const settingsMap = await loadCourseGradeSettingsMap([course.id]);
  return settingsMap.get(course.id) ?? rowToCourseGradeSettings(undefined);
}

export async function saveCourseGradeSettings(
  parentUserId: string,
  courseId: string,
  input: CourseGradeSettings,
): Promise<boolean> {
  const course = await getGradebookCourse(parentUserId, courseId);
  if (!course) return false;

  const weightCategoriesJson = JSON.stringify(
    input.weightCategories.map((c) => ({
      name: c.name.trim(),
      weight: c.weight,
    })),
  );

  await db
    .insert(courseGradeSettings)
    .values({
      courseId: course.id,
      credits: input.credits,
      gradeScale: input.gradeScale,
      gradeDisplay: input.gradeDisplay,
      useGradeWeights: input.useGradeWeights,
      weightCategoriesJson,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: courseGradeSettings.courseId,
      set: {
        credits: input.credits,
        gradeScale: input.gradeScale,
        gradeDisplay: input.gradeDisplay,
        useGradeWeights: input.useGradeWeights,
        weightCategoriesJson,
        updatedAt: new Date(),
      },
    });

  return true;
}

export async function updateAssignmentWeightCategory(
  parentUserId: string,
  courseId: string,
  assignmentId: string,
  weightCategory: string,
): Promise<boolean> {
  const course = await getGradebookCourse(parentUserId, courseId);
  if (!course) return false;

  const updated = await db
    .update(assignments)
    .set({ weightCategory: weightCategory.trim() || null })
    .where(
      and(eq(assignments.id, assignmentId), eq(assignments.courseId, course.id)),
    )
    .returning({ id: assignments.id });

  return updated.length > 0;
}
