import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  courses,
  gradeLines,
  highSchoolCoursePool,
  highSchoolPlannedCourses,
  highSchoolPlans,
  households,
  lessons,
  questions,
  users,
} from "@/db/schema";
import {
  takingCountsTowardLessonProgress,
} from "@/domain/courses";
import {
  computeCurrentGrade,
  DEFAULT_COURSE_GRADE_SETTINGS,
  inferWeightCategory,
  letterForPercent,
  parseWeightCategories,
  type GradeScore,
} from "@/domain/gradebook";
import {
  ALABAMA_TRACK_PRESETS,
  DEFAULT_ALABAMA_COURSE_POOL,
  defaultMilestones,
  defaultSubjectTargets,
  isHonorsLevel,
  isPlanGradeLevel,
  isPlannedCourseStatus,
  isSubjectAreaKey,
  parseMilestones,
  parseSubjectTargets,
  roundCredits,
  type HighSchoolPlanRecord,
  type HonorsLevel,
  type PlanGradeLevel,
  type PlanMilestone,
  type PlannedCourse,
  type PlannedCourseStatus,
  type PlannerLinkedCourseOption,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
} from "@/domain/high-school-planner";
import { householdIdForParent } from "@/server/auth-context";
import { resolveStudentEffectiveCourses } from "@/server/course-enrollments";
import { getActivityTotalsForStudent } from "@/server/logs";

export type PlannerStudentOption = {
  id: string;
  name: string;
};

export type HighSchoolPlannerWorkspaceData = {
  householdName: string;
  students: PlannerStudentOption[];
  selectedStudentId: string | null;
  pool: PoolCourse[];
  plan: HighSchoolPlanRecord | null;
  availableCourses: PlannerLinkedCourseOption[];
  volunteerHours: number;
  verifiedVolunteerHours: number;
  totalActivityHours: number;
  honorsCount: number;
};

export async function loadStudentCourseStatsMap(
  studentUserId: string,
): Promise<Map<string, PlannerLinkedCourseOption>> {
  const effective = await resolveStudentEffectiveCourses(studentUserId);
  const map = new Map<string, PlannerLinkedCourseOption>();
  if (effective.length === 0) return map;

  const courseIds = effective.map((e) => e.courseId);
  const [courseMetaRows, gradeSettingRows, lessonRows, takingRows] =
    await Promise.all([
      db
        .select({ id: courses.id, status: courses.status })
        .from(courses)
        .where(inArray(courses.id, courseIds)),
      db
        .select({
          courseId: courseGradeSettings.courseId,
          credits: courseGradeSettings.credits,
          gradeScale: courseGradeSettings.gradeScale,
          useGradeWeights: courseGradeSettings.useGradeWeights,
          weightCategoriesJson: courseGradeSettings.weightCategoriesJson,
        })
        .from(courseGradeSettings)
        .where(inArray(courseGradeSettings.courseId, courseIds)),
      db
        .select({ id: lessons.id, courseId: lessons.courseId })
        .from(lessons)
        .where(inArray(lessons.courseId, courseIds)),
      db
        .select({
          takingId: assignmentTakings.id,
          assignmentId: assignments.id,
          courseId: assignments.courseId,
          lessonId: assignments.lessonId,
          title: assignments.title,
          weightCategory: assignments.weightCategory,
          status: assignmentTakings.status,
          graded: assignmentTakings.graded,
        })
        .from(assignmentTakings)
        .innerJoin(
          assignments,
          eq(assignmentTakings.assignmentId, assignments.id),
        )
        .where(
          and(
            inArray(assignments.courseId, courseIds),
            eq(assignmentTakings.studentUserId, studentUserId),
          ),
        ),
    ]);

  const statusByCourse = new Map(courseMetaRows.map((c) => [c.id, c.status]));
  const settingsByCourse = new Map(
    gradeSettingRows.map((row) => [
      row.courseId,
      {
        credits: row.credits,
        gradeScale: row.gradeScale,
        useGradeWeights: row.useGradeWeights,
        weightCategories: parseWeightCategories(row.weightCategoriesJson),
      },
    ]),
  );

  const gradedTakings = takingRows.filter((r) => r.graded);
  const possibleByAssignment = new Map<string, number>();
  const earnedByTaking = new Map<string, number>();

  if (gradedTakings.length > 0) {
    const assignmentIds = [
      ...new Set(gradedTakings.map((r) => r.assignmentId)),
    ];
    const takingIds = gradedTakings.map((r) => r.takingId);
    const [qRows, gRows] = await Promise.all([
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
    for (const q of qRows) {
      possibleByAssignment.set(
        q.assignmentId,
        (possibleByAssignment.get(q.assignmentId) ?? 0) + q.pointsPossible,
      );
    }
    for (const g of gRows) {
      earnedByTaking.set(
        g.takingId,
        (earnedByTaking.get(g.takingId) ?? 0) + g.pointsEarned,
      );
    }
  }

  const scoresByCourse = new Map<string, GradeScore[]>();
  for (const row of gradedTakings) {
    const cs = settingsByCourse.get(row.courseId);
    const cats =
      cs?.weightCategories ?? DEFAULT_COURSE_GRADE_SETTINGS.weightCategories;
    const list = scoresByCourse.get(row.courseId) ?? [];
    list.push({
      earned: earnedByTaking.get(row.takingId) ?? 0,
      possible: possibleByAssignment.get(row.assignmentId) ?? 0,
      category: row.weightCategory ?? inferWeightCategory(row.title, cats),
    });
    scoresByCourse.set(row.courseId, list);
  }

  const lessonsByCourse = new Map<string, string[]>();
  for (const l of lessonRows) {
    const list = lessonsByCourse.get(l.courseId) ?? [];
    list.push(l.id);
    lessonsByCourse.set(l.courseId, list);
  }

  const takingsByLesson = new Map<
    string,
    Array<{ status: string; graded: boolean }>
  >();
  for (const t of takingRows) {
    if (!t.lessonId) continue;
    const list = takingsByLesson.get(t.lessonId) ?? [];
    list.push({ status: t.status, graded: t.graded });
    takingsByLesson.set(t.lessonId, list);
  }

  for (const entry of effective) {
    const cs = settingsByCourse.get(entry.courseId);
    const gradePercent = computeCurrentGrade(
      scoresByCourse.get(entry.courseId) ?? [],
      {
        useGradeWeights:
          cs?.useGradeWeights ?? DEFAULT_COURSE_GRADE_SETTINGS.useGradeWeights,
        weightCategories:
          cs?.weightCategories ?? DEFAULT_COURSE_GRADE_SETTINGS.weightCategories,
      },
    );
    const gradeScale =
      cs?.gradeScale ?? DEFAULT_COURSE_GRADE_SETTINGS.gradeScale;
    const courseLessons = lessonsByCourse.get(entry.courseId) ?? [];
    let completedLessons = 0;
    for (const lid of courseLessons) {
      const lt = takingsByLesson.get(lid) ?? [];
      if (lt.length > 0 && lt.every(takingCountsTowardLessonProgress)) {
        completedLessons += 1;
      }
    }

    map.set(entry.courseId, {
      id: entry.courseId,
      title: entry.courseTitle,
      credits: roundCredits(
        cs?.credits ?? DEFAULT_COURSE_GRADE_SETTINGS.credits,
      ),
      gradePercent,
      letter:
        gradePercent != null ? letterForPercent(gradePercent, gradeScale) : null,
      completedLessons,
      totalLessons: courseLessons.length,
      status: statusByCourse.get(entry.courseId) ?? "active",
    });
  }

  return map;
}

async function requireParentHousehold(parentUserId: string): Promise<string> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) {
    throw new Error("Parent authorization required");
  }
  return householdId;
}

async function assertStudentInHousehold(
  householdId: string,
  studentUserId: string,
): Promise<void> {
  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, studentUserId),
        eq(users.householdId, householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);

  if (!student) {
    throw new Error("Student not found in household");
  }
}

async function ensureHouseholdCoursePoolSeeded(householdId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`hs_pool:${householdId}`}))`,
    );

    const existing = await tx
      .select({ id: highSchoolCoursePool.id })
      .from(highSchoolCoursePool)
      .where(eq(highSchoolCoursePool.householdId, householdId))
      .limit(1);

    if (existing.length > 0) return;

    await tx.insert(highSchoolCoursePool).values(
      DEFAULT_ALABAMA_COURSE_POOL.map((course) => ({
        householdId,
        title: course.title,
        subjectArea: course.subjectArea,
        defaultCredits: course.defaultCredits,
        recommendedGrade: course.recommendedGrade,
        notes: course.notes,
      })),
    );
  });
}

async function listPoolCoursesForHousehold(
  householdId: string,
): Promise<PoolCourse[]> {
  const rows = await db
    .select({
      id: highSchoolCoursePool.id,
      title: highSchoolCoursePool.title,
      subjectArea: highSchoolCoursePool.subjectArea,
      defaultCredits: highSchoolCoursePool.defaultCredits,
      recommendedGrade: highSchoolCoursePool.recommendedGrade,
      notes: highSchoolCoursePool.notes,
    })
    .from(highSchoolCoursePool)
    .where(eq(highSchoolCoursePool.householdId, householdId))
    .orderBy(asc(highSchoolCoursePool.subjectArea), asc(highSchoolCoursePool.title));

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    subjectArea: isSubjectAreaKey(row.subjectArea) ? row.subjectArea : "electives",
    defaultCredits: roundCredits(row.defaultCredits),
    recommendedGrade:
      row.recommendedGrade != null && isPlanGradeLevel(row.recommendedGrade)
        ? row.recommendedGrade
        : null,
    notes: row.notes,
  }));
}

async function ensurePlanRowForStudent(
  householdId: string,
  studentUserId: string,
) {
  const [created] = await db
    .insert(highSchoolPlans)
    .values({
      householdId,
      studentUserId,
      trackName: ALABAMA_TRACK_PRESETS.alabama_option_a.name,
      graduationYear: null,
      subjectTargetsJson: JSON.stringify(defaultSubjectTargets("alabama_option_a")),
      milestonesJson: JSON.stringify(defaultMilestones()),
    })
    .onConflictDoNothing({
      target: highSchoolPlans.studentUserId,
    })
    .returning();

  if (created) return created;

  const [existing] = await db
    .select()
    .from(highSchoolPlans)
    .where(
      and(
        eq(highSchoolPlans.householdId, householdId),
        eq(highSchoolPlans.studentUserId, studentUserId),
      ),
    )
    .limit(1);

  if (!existing) {
    throw new Error("Unable to load high school plan");
  }

  return existing;
}

async function loadPlanRecord(
  householdId: string,
  studentUserId: string,
  courseStatsMap?: Map<string, PlannerLinkedCourseOption>,
): Promise<HighSchoolPlanRecord> {
  const planRow = await ensurePlanRowForStudent(householdId, studentUserId);
  const [courseRows, stats] = await Promise.all([
    db
      .select()
      .from(highSchoolPlannedCourses)
      .where(eq(highSchoolPlannedCourses.planId, planRow.id))
      .orderBy(
        asc(highSchoolPlannedCourses.gradeLevel),
        asc(highSchoolPlannedCourses.sortOrder),
        asc(highSchoolPlannedCourses.title),
      ),
    courseStatsMap
      ? Promise.resolve(courseStatsMap)
      : loadStudentCourseStatsMap(studentUserId),
  ]);

  const plannedCourses: PlannedCourse[] = courseRows.map((row) => {
    const linked = row.courseId ? stats.get(row.courseId) : undefined;
    const derivedStatus: PlannedCourseStatus = isPlannedCourseStatus(row.status)
      ? row.status
      : "planned";
    const resolvedStatus: PlannedCourseStatus = linked
      ? linked.status === "completed" ||
        (linked.totalLessons > 0 &&
          linked.completedLessons >= linked.totalLessons)
        ? "completed"
        : derivedStatus === "completed"
          ? "completed"
          : "in_progress"
      : derivedStatus;

    return {
      id: row.id,
      poolCourseId: row.poolCourseId,
      courseId: row.courseId,
      title: row.title,
      subjectArea: isSubjectAreaKey(row.subjectArea)
        ? row.subjectArea
        : "electives",
      gradeLevel: isPlanGradeLevel(row.gradeLevel) ? row.gradeLevel : 9,
      credits: roundCredits(row.credits),
      honorsLevel: isHonorsLevel(row.honorsLevel) ? row.honorsLevel : "standard",
      status: resolvedStatus,
      notes: row.notes,
      sortOrder: row.sortOrder,
      linkedCourseTitle: linked?.title ?? null,
      linkedGradePercent: linked?.gradePercent ?? null,
      linkedLetter: linked?.letter ?? null,
      linkedCompletedLessons: linked?.completedLessons,
      linkedTotalLessons: linked?.totalLessons,
    };
  });

  return {
    id: planRow.id,
    studentUserId: planRow.studentUserId,
    trackName: planRow.trackName,
    graduationYear: planRow.graduationYear,
    serviceHoursTarget: planRow.serviceHoursTarget ?? null,
    subjectTargets: parseSubjectTargets(planRow.subjectTargetsJson),
    milestones: parseMilestones(planRow.milestonesJson),
    plannedCourses,
    updatedAt: planRow.updatedAt.toISOString(),
  };
}

export async function getHighSchoolPlannerWorkspaceData(
  parentUserId: string,
  preferredStudentId?: string | null,
): Promise<HighSchoolPlannerWorkspaceData> {
  const householdId = await requireParentHousehold(parentUserId);
  await ensureHouseholdCoursePoolSeeded(householdId);

  const [householdRows, students] = await Promise.all([
    db
      .select({ name: households.name })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1),
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(and(eq(users.householdId, householdId), eq(users.role, "student")))
      .orderBy(asc(users.sortOrder), asc(users.name)),
  ]);

  const selectedStudent =
    (preferredStudentId
      ? students.find((s) => s.id === preferredStudentId)
      : undefined) ?? students[0] ?? null;

  const [pool, courseStatsMap, activityTotals] = await Promise.all([
    listPoolCoursesForHousehold(householdId),
    selectedStudent
      ? loadStudentCourseStatsMap(selectedStudent.id)
      : Promise.resolve(new Map<string, PlannerLinkedCourseOption>()),
    selectedStudent
      ? getActivityTotalsForStudent(selectedStudent.id)
      : Promise.resolve({
          volunteerHours: 0,
          verifiedVolunteerHours: 0,
          totalActivityHours: 0,
          honorsCount: 0,
        }),
  ]);
  const plan = selectedStudent
    ? await loadPlanRecord(householdId, selectedStudent.id, courseStatsMap)
    : null;

  const availableCourses = [...courseStatsMap.values()].sort((a, b) =>
    a.title.localeCompare(b.title),
  );

  return {
    householdName: householdRows[0]?.name ?? "Homeschool Academy",
    students,
    selectedStudentId: selectedStudent?.id ?? null,
    pool,
    plan,
    availableCourses,
    volunteerHours: activityTotals.volunteerHours,
    verifiedVolunteerHours: activityTotals.verifiedVolunteerHours,
    totalActivityHours: activityTotals.totalActivityHours,
    honorsCount: activityTotals.honorsCount,
  };
}

export async function saveHighSchoolPlanSettings(
  parentUserId: string,
  input: {
    studentUserId: string;
    trackName: string;
    graduationYear: number | null;
    serviceHoursTarget?: number | null;
    subjectTargets: SubjectTargets;
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  const patch: Partial<typeof highSchoolPlans.$inferInsert> = {
    trackName: input.trackName,
    graduationYear: input.graduationYear,
    subjectTargetsJson: JSON.stringify(input.subjectTargets),
    updatedAt: new Date(),
  };
  if (input.serviceHoursTarget !== undefined) {
    patch.serviceHoursTarget = input.serviceHoursTarget;
  }

  await db
    .update(highSchoolPlans)
    .set(patch)
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, input.studentUserId);
}

export async function saveServiceHoursTargetForStudent(
  parentUserId: string,
  studentUserId: string,
  serviceHoursTarget: number | null,
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, studentUserId);

  await db
    .update(highSchoolPlans)
    .set({
      serviceHoursTarget,
      updatedAt: new Date(),
    })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, studentUserId);
}

export async function applyTrackPresetForStudent(
  parentUserId: string,
  studentUserId: string,
  presetKey: TrackPresetKey,
): Promise<HighSchoolPlanRecord> {
  const preset = ALABAMA_TRACK_PRESETS[presetKey];
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, studentUserId);

  await db
    .update(highSchoolPlans)
    .set({
      trackName: preset.name,
      subjectTargetsJson: JSON.stringify(preset.targets),
      updatedAt: new Date(),
    })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, studentUserId);
}

export async function saveHighSchoolMilestones(
  parentUserId: string,
  input: {
    studentUserId: string;
    milestones: PlanMilestone[];
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  await db
    .update(highSchoolPlans)
    .set({
      milestonesJson: JSON.stringify(input.milestones),
      updatedAt: new Date(),
    })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, input.studentUserId);
}

async function resolveHouseholdCourseId(
  householdId: string,
  courseId: string | null | undefined,
): Promise<string | null> {
  if (!courseId) return null;
  const [row] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .limit(1);
  return row?.id ?? null;
}

export async function addPlannedCourseForStudent(
  parentUserId: string,
  input: {
    studentUserId: string;
    poolCourseId?: string | null;
    courseId?: string | null;
    title: string;
    subjectArea: SubjectAreaKey;
    gradeLevel: PlanGradeLevel;
    credits: number;
    honorsLevel?: HonorsLevel;
    status?: PlannedCourseStatus;
    notes?: string | null;
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  let verifiedPoolCourseId: string | null = null;
  if (input.poolCourseId) {
    const [poolRow] = await db
      .select({ id: highSchoolCoursePool.id })
      .from(highSchoolCoursePool)
      .where(
        and(
          eq(highSchoolCoursePool.id, input.poolCourseId),
          eq(highSchoolCoursePool.householdId, householdId),
        ),
      )
      .limit(1);
    verifiedPoolCourseId = poolRow?.id ?? null;
  }

  const verifiedCourseId = await resolveHouseholdCourseId(
    householdId,
    input.courseId,
  );

  const existingInGrade = await db
    .select({ sortOrder: highSchoolPlannedCourses.sortOrder })
    .from(highSchoolPlannedCourses)
    .where(
      and(
        eq(highSchoolPlannedCourses.planId, planRow.id),
        eq(highSchoolPlannedCourses.gradeLevel, input.gradeLevel),
      ),
    );
  const maxOrder = existingInGrade.reduce(
    (max, r) => (r.sortOrder > max ? r.sortOrder : max),
    0,
  );

  await db.insert(highSchoolPlannedCourses).values({
    planId: planRow.id,
    poolCourseId: verifiedPoolCourseId,
    courseId: verifiedCourseId,
    title: input.title,
    subjectArea: input.subjectArea,
    gradeLevel: input.gradeLevel,
    credits: roundCredits(input.credits),
    honorsLevel: input.honorsLevel ?? "standard",
    status: input.status ?? "planned",
    notes: input.notes ?? null,
    sortOrder: maxOrder + 1,
  });

  await db
    .update(highSchoolPlans)
    .set({ updatedAt: new Date() })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, input.studentUserId);
}

export async function updatePlannedCourseForStudent(
  parentUserId: string,
  input: {
    studentUserId: string;
    plannedCourseId: string;
    courseId?: string | null;
    title?: string;
    subjectArea?: SubjectAreaKey;
    gradeLevel?: PlanGradeLevel;
    credits?: number;
    honorsLevel?: HonorsLevel;
    status?: PlannedCourseStatus;
    notes?: string | null;
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  const patch: Partial<typeof highSchoolPlannedCourses.$inferInsert> = {};
  if (input.courseId !== undefined) {
    patch.courseId = await resolveHouseholdCourseId(householdId, input.courseId);
  }
  if (input.title !== undefined) patch.title = input.title;
  if (input.subjectArea !== undefined) patch.subjectArea = input.subjectArea;
  if (input.gradeLevel !== undefined) patch.gradeLevel = input.gradeLevel;
  if (input.credits !== undefined) patch.credits = roundCredits(input.credits);
  if (input.honorsLevel !== undefined) patch.honorsLevel = input.honorsLevel;
  if (input.status !== undefined) patch.status = input.status;
  if (input.notes !== undefined) patch.notes = input.notes;

  if (Object.keys(patch).length > 0) {
    await db
      .update(highSchoolPlannedCourses)
      .set(patch)
      .where(
        and(
          eq(highSchoolPlannedCourses.id, input.plannedCourseId),
          eq(highSchoolPlannedCourses.planId, planRow.id),
        ),
      );

    await db
      .update(highSchoolPlans)
      .set({ updatedAt: new Date() })
      .where(eq(highSchoolPlans.id, planRow.id));
  }

  return loadPlanRecord(householdId, input.studentUserId);
}

export async function deletePlannedCourseForStudent(
  parentUserId: string,
  studentUserId: string,
  plannedCourseId: string,
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, studentUserId);

  await db
    .delete(highSchoolPlannedCourses)
    .where(
      and(
        eq(highSchoolPlannedCourses.id, plannedCourseId),
        eq(highSchoolPlannedCourses.planId, planRow.id),
      ),
    );

  await db
    .update(highSchoolPlans)
    .set({ updatedAt: new Date() })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, studentUserId);
}

export async function createPoolCourseForHousehold(
  parentUserId: string,
  input: {
    title: string;
    subjectArea: SubjectAreaKey;
    defaultCredits: number;
    recommendedGrade: PlanGradeLevel | null;
    notes: string | null;
  },
): Promise<PoolCourse[]> {
  const householdId = await requireParentHousehold(parentUserId);
  await db.insert(highSchoolCoursePool).values({
    householdId,
    title: input.title,
    subjectArea: input.subjectArea,
    defaultCredits: roundCredits(input.defaultCredits),
    recommendedGrade: input.recommendedGrade,
    notes: input.notes,
  });

  return listPoolCoursesForHousehold(householdId);
}

export async function deletePoolCourseForHousehold(
  parentUserId: string,
  poolCourseId: string,
): Promise<PoolCourse[]> {
  const householdId = await requireParentHousehold(parentUserId);
  await db
    .delete(highSchoolCoursePool)
    .where(
      and(
        eq(highSchoolCoursePool.id, poolCourseId),
        eq(highSchoolCoursePool.householdId, householdId),
      ),
    );

  return listPoolCoursesForHousehold(householdId);
}
