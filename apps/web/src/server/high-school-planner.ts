import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  highSchoolCoursePool,
  highSchoolPlannedCourses,
  highSchoolPlans,
  users,
} from "@/db/schema";
import {
  ALABAMA_TRACK_PRESETS,
  DEFAULT_ALABAMA_COURSE_POOL,
  defaultMilestones,
  defaultSubjectTargets,
  isPlanGradeLevel,
  isPlannedCourseStatus,
  isSubjectAreaKey,
  parseMilestones,
  parseSubjectTargets,
  roundCredits,
  type HighSchoolPlanRecord,
  type PlanGradeLevel,
  type PlanMilestone,
  type PlannedCourse,
  type PlannedCourseStatus,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
} from "@/domain/high-school-planner";

export type PlannerStudentOption = {
  id: string;
  name: string;
};

export type HighSchoolPlannerWorkspaceData = {
  students: PlannerStudentOption[];
  selectedStudentId: string | null;
  pool: PoolCourse[];
  plan: HighSchoolPlanRecord | null;
};

async function requireParentHousehold(parentUserId: string): Promise<string> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);

  if (!parent || parent.role !== "parent") {
    throw new Error("Parent authorization required");
  }
  return parent.householdId;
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
): Promise<HighSchoolPlanRecord> {
  const planRow = await ensurePlanRowForStudent(householdId, studentUserId);
  const courseRows = await db
    .select()
    .from(highSchoolPlannedCourses)
    .where(eq(highSchoolPlannedCourses.planId, planRow.id))
    .orderBy(
      asc(highSchoolPlannedCourses.gradeLevel),
      asc(highSchoolPlannedCourses.sortOrder),
      asc(highSchoolPlannedCourses.title),
    );

  const plannedCourses: PlannedCourse[] = courseRows.map((row) => ({
    id: row.id,
    poolCourseId: row.poolCourseId,
    title: row.title,
    subjectArea: isSubjectAreaKey(row.subjectArea) ? row.subjectArea : "electives",
    gradeLevel: isPlanGradeLevel(row.gradeLevel) ? row.gradeLevel : 9,
    credits: roundCredits(row.credits),
    status: isPlannedCourseStatus(row.status) ? row.status : "planned",
    notes: row.notes,
    sortOrder: row.sortOrder,
  }));

  return {
    id: planRow.id,
    studentUserId: planRow.studentUserId,
    trackName: planRow.trackName,
    graduationYear: planRow.graduationYear,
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

  const students = await db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(eq(users.householdId, householdId), eq(users.role, "student")))
    .orderBy(asc(users.sortOrder), asc(users.name));

  const selectedStudent =
    (preferredStudentId
      ? students.find((s) => s.id === preferredStudentId)
      : undefined) ?? students[0] ?? null;

  const pool = await listPoolCoursesForHousehold(householdId);
  const plan = selectedStudent
    ? await loadPlanRecord(householdId, selectedStudent.id)
    : null;

  return {
    students,
    selectedStudentId: selectedStudent?.id ?? null,
    pool,
    plan,
  };
}

export async function saveHighSchoolPlanSettings(
  parentUserId: string,
  input: {
    studentUserId: string;
    trackName: string;
    graduationYear: number | null;
    subjectTargets: SubjectTargets;
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  await db
    .update(highSchoolPlans)
    .set({
      trackName: input.trackName,
      graduationYear: input.graduationYear,
      subjectTargetsJson: JSON.stringify(input.subjectTargets),
      updatedAt: new Date(),
    })
    .where(eq(highSchoolPlans.id, planRow.id));

  return loadPlanRecord(householdId, input.studentUserId);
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

export async function addPlannedCourseForStudent(
  parentUserId: string,
  input: {
    studentUserId: string;
    poolCourseId?: string | null;
    title: string;
    subjectArea: SubjectAreaKey;
    gradeLevel: PlanGradeLevel;
    credits: number;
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
    title: input.title,
    subjectArea: input.subjectArea,
    gradeLevel: input.gradeLevel,
    credits: roundCredits(input.credits),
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
    title?: string;
    subjectArea?: SubjectAreaKey;
    gradeLevel?: PlanGradeLevel;
    credits?: number;
    status?: PlannedCourseStatus;
    notes?: string | null;
  },
): Promise<HighSchoolPlanRecord> {
  const householdId = await requireParentHousehold(parentUserId);
  await assertStudentInHousehold(householdId, input.studentUserId);
  const planRow = await ensurePlanRowForStudent(householdId, input.studentUserId);

  const patch: Partial<typeof highSchoolPlannedCourses.$inferInsert> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.subjectArea !== undefined) patch.subjectArea = input.subjectArea;
  if (input.gradeLevel !== undefined) patch.gradeLevel = input.gradeLevel;
  if (input.credits !== undefined) patch.credits = roundCredits(input.credits);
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
