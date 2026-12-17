import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  courses,
  gradeLines,
  lessons,
  questions,
  users,
} from "@/db/schema";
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
  type GradeWeightCategory,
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

async function gradedScoresForCourse(
  courseId: string,
  studentUserId: string,
  weightCategories: GradeWeightCategory[],
): Promise<GradeScore[]> {
  const rows = await db
    .select({
      id: assignmentTakings.id,
      assignmentId: assignments.id,
      title: assignments.title,
      weightCategory: assignments.weightCategory,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignmentTakings.studentUserId, studentUserId),
        eq(assignmentTakings.graded, true),
      ),
    );

  if (rows.length === 0) return [];

  const assignmentIds = [...new Set(rows.map((r) => r.assignmentId))];
  const takingIds = rows.map((r) => r.id);

  const questionRows = await db
    .select({
      assignmentId: questions.assignmentId,
      pointsPossible: questions.pointsPossible,
    })
    .from(questions)
    .where(inArray(questions.assignmentId, assignmentIds));

  const possibleByAssignment = new Map<string, number>();
  for (const q of questionRows) {
    possibleByAssignment.set(
      q.assignmentId,
      (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
    );
  }

  const gradeRows = await db
    .select({
      takingId: gradeLines.takingId,
      pointsEarned: gradeLines.pointsEarned,
    })
    .from(gradeLines)
    .where(inArray(gradeLines.takingId, takingIds));

  const earnedByTaking = new Map<string, number>();
  for (const g of gradeRows) {
    earnedByTaking.set(
      g.takingId,
      (earnedByTaking.get(g.takingId) ?? 0) + g.pointsEarned,
    );
  }

  return rows.map((row) => ({
    earned: earnedByTaking.get(row.id) ?? 0,
    possible: possibleByAssignment.get(row.assignmentId) ?? 0,
    category:
      row.weightCategory ?? inferWeightCategory(row.title, weightCategories),
  }));
}

export async function listGradebookCourses(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<GradebookCourseCard[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentName: users.name,
      studentUserId: users.id,
    })
    .from(courses)
    .innerJoin(users, eq(courses.studentUserId, users.id))
    .where(
      studentUserId
        ? and(
            eq(courses.householdId, householdId),
            eq(courses.studentUserId, studentUserId),
          )
        : eq(courses.householdId, householdId),
    );

  const settingsMap = await loadCourseGradeSettingsMap(
    courseRows.map((c) => c.id),
  );

  return Promise.all(
    courseRows.map(async (row) => {
      const settings =
        settingsMap.get(row.id) ?? rowToCourseGradeSettings(undefined);
      const scores = await gradedScoresForCourse(
        row.id,
        row.studentUserId,
        settings.weightCategories,
      );
      return {
        id: row.id,
        title: row.title,
        studentName: row.studentName,
        gradeScale: settings.gradeScale,
        currentGradePercent: computeCurrentGrade(scores, {
          useGradeWeights: settings.useGradeWeights,
          weightCategories: settings.weightCategories,
        }),
      };
    }),
  );
}

export async function getGradebookCourse(
  parentUserId: string,
  courseId: string,
): Promise<GradebookCourseCard | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const [row] = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentName: users.name,
      studentUserId: users.id,
    })
    .from(courses)
    .innerJoin(users, eq(courses.studentUserId, users.id))
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .limit(1);

  if (!row) return null;

  const settingsMap = await loadCourseGradeSettingsMap([row.id]);
  const settings =
    settingsMap.get(row.id) ?? rowToCourseGradeSettings(undefined);
  const scores = await gradedScoresForCourse(
    row.id,
    row.studentUserId,
    settings.weightCategories,
  );

  return {
    id: row.id,
    title: row.title,
    studentName: row.studentName,
    gradeScale: settings.gradeScale,
    currentGradePercent: computeCurrentGrade(scores, {
      useGradeWeights: settings.useGradeWeights,
      weightCategories: settings.weightCategories,
    }),
  };
}

async function isStudent(studentUserId: string): Promise<boolean> {
  const [student] = await db
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);
  return student?.role === "student";
}

export async function listGradebookCoursesForStudent(
  studentUserId: string,
): Promise<GradebookCourseCard[]> {
  if (!(await isStudent(studentUserId))) return [];

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentName: users.name,
      studentUserId: users.id,
    })
    .from(courses)
    .innerJoin(users, eq(courses.studentUserId, users.id))
    .where(eq(courses.studentUserId, studentUserId));

  const settingsMap = await loadCourseGradeSettingsMap(
    courseRows.map((c) => c.id),
  );

  return Promise.all(
    courseRows.map(async (row) => {
      const settings =
        settingsMap.get(row.id) ?? rowToCourseGradeSettings(undefined);
      const scores = await gradedScoresForCourse(
        row.id,
        row.studentUserId,
        settings.weightCategories,
      );
      return {
        id: row.id,
        title: row.title,
        studentName: row.studentName,
        gradeScale: settings.gradeScale,
        currentGradePercent: computeCurrentGrade(scores, {
          useGradeWeights: settings.useGradeWeights,
          weightCategories: settings.weightCategories,
        }),
      };
    }),
  );
}

export async function getGradebookCourseForStudent(
  studentUserId: string,
  courseId: string,
): Promise<GradebookCourseCard | null> {
  if (!(await isStudent(studentUserId))) return null;

  const [row] = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentName: users.name,
      studentUserId: users.id,
    })
    .from(courses)
    .innerJoin(users, eq(courses.studentUserId, users.id))
    .where(
      and(eq(courses.id, courseId), eq(courses.studentUserId, studentUserId)),
    )
    .limit(1);

  if (!row) return null;

  const settingsMap = await loadCourseGradeSettingsMap([row.id]);
  const settings =
    settingsMap.get(row.id) ?? rowToCourseGradeSettings(undefined);
  const scores = await gradedScoresForCourse(
    row.id,
    row.studentUserId,
    settings.weightCategories,
  );

  return {
    id: row.id,
    title: row.title,
    studentName: row.studentName,
    gradeScale: settings.gradeScale,
    currentGradePercent: computeCurrentGrade(scores, {
      useGradeWeights: settings.useGradeWeights,
      weightCategories: settings.weightCategories,
    }),
  };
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

  const questionRows = await db
    .select({
      assignmentId: questions.assignmentId,
      pointsPossible: questions.pointsPossible,
    })
    .from(questions)
    .where(inArray(questions.assignmentId, assignmentIds));

  const possibleByAssignment = new Map<string, number>();
  for (const q of questionRows) {
    possibleByAssignment.set(
      q.assignmentId,
      (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
    );
  }

  const gradeRows = await db
    .select({
      takingId: gradeLines.takingId,
      pointsEarned: gradeLines.pointsEarned,
    })
    .from(gradeLines)
    .where(inArray(gradeLines.takingId, takingIds));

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
      dueDate: row.dueDate,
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
  const course = await getGradebookCourse(parentUserId, courseId);
  if (!course) return [];

  const [owned] = await db
    .select({ studentUserId: courses.studentUserId })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!owned?.studentUserId) return [];

  return takingsForStudentCourse(courseId, owned.studentUserId, true);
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
