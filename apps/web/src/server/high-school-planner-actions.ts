"use server";

import { z } from "zod";
import { requireParent } from "@/auth/session";
import { revalidatePlannerSurfaces } from "@/server/revalidate";
import {
  HONORS_LEVELS,
  PLAN_GRADE_LEVELS,
  PLANNED_COURSE_STATUSES,
  SUBJECT_AREA_KEYS,
  type HighSchoolPlanRecord,
  type HonorsLevel,
  type PlanGradeLevel,
  type PlanMilestone,
  type PlannedCourseStatus,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
} from "@/domain/high-school-planner";
import {
  addPlannedCourseForStudent,
  applyTrackPresetForStudent,
  createPoolCourseForHousehold,
  deletePlannedCourseForStudent,
  deletePoolCourseForHousehold,
  saveHighSchoolMilestones,
  saveHighSchoolPlanSettings,
  saveServiceHoursTargetForStudent,
  updatePlannedCourseForStudent,
} from "@/server/high-school-planner";

const subjectAreaSchema = z.enum(
  SUBJECT_AREA_KEYS as unknown as [SubjectAreaKey, ...SubjectAreaKey[]],
);

const gradeLevelSchema = z
  .number()
  .int()
  .refine((n): n is PlanGradeLevel =>
    (PLAN_GRADE_LEVELS as readonly number[]).includes(n),
  );

const statusSchema = z.enum(
  PLANNED_COURSE_STATUSES as unknown as [
    PlannedCourseStatus,
    ...PlannedCourseStatus[],
  ],
);

const subjectTargetsSchema = z.object({
  english: z.number().min(0).max(20),
  math: z.number().min(0).max(20),
  science: z.number().min(0).max(20),
  social_studies: z.number().min(0).max(20),
  pe: z.number().min(0).max(20),
  career_prep: z.number().min(0).max(20),
  health: z.number().min(0).max(20),
  cte_lang_arts: z.number().min(0).max(20),
  electives: z.number().min(0).max(20),
});

const milestoneSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1, "Milestone label is required").max(160),
  category: z.string().trim().max(60),
  completed: z.boolean(),
  notes: z.string().max(500),
});

const saveSettingsSchema = z.object({
  studentUserId: z.string().uuid(),
  trackName: z.string().trim().min(1).max(120),
  graduationYear: z.number().int().min(2020).max(2050).nullable(),
  serviceHoursTarget: z.number().min(0).max(5000).nullable().optional(),
  subjectTargets: subjectTargetsSchema,
});

const saveServiceTargetSchema = z.object({
  studentUserId: z.string().uuid(),
  serviceHoursTarget: z.number().min(0).max(5000).nullable(),
});

const applyPresetSchema = z.object({
  studentUserId: z.string().uuid(),
  presetKey: z.enum(["alabama_option_a", "alabama_option_b"]),
});

const saveMilestonesSchema = z.object({
  studentUserId: z.string().uuid(),
  milestones: z.array(milestoneSchema).max(50),
});

const honorsLevelSchema = z.enum(
  HONORS_LEVELS as unknown as [HonorsLevel, ...HonorsLevel[]],
);

const addPlannedCourseSchema = z.object({
  studentUserId: z.string().uuid(),
  poolCourseId: z.string().uuid().nullable().optional(),
  courseId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1, "Course title is required").max(160),
  subjectArea: subjectAreaSchema,
  gradeLevel: gradeLevelSchema,
  credits: z.number().min(0.25).max(10),
  honorsLevel: honorsLevelSchema.optional(),
  status: statusSchema.optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

const updatePlannedCourseSchema = z.object({
  studentUserId: z.string().uuid(),
  plannedCourseId: z.string().uuid(),
  courseId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  subjectArea: subjectAreaSchema.optional(),
  gradeLevel: gradeLevelSchema.optional(),
  credits: z.number().min(0.25).max(10).optional(),
  honorsLevel: honorsLevelSchema.optional(),
  status: statusSchema.optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

const deletePlannedCourseSchema = z.object({
  studentUserId: z.string().uuid(),
  plannedCourseId: z.string().uuid(),
});

const createPoolCourseSchema = z.object({
  title: z.string().trim().min(1, "Course title is required").max(160),
  subjectArea: subjectAreaSchema,
  defaultCredits: z.number().min(0.25).max(10),
  recommendedGrade: gradeLevelSchema.nullable(),
  notes: z.string().trim().max(500).nullable(),
});

const deletePoolCourseSchema = z.object({
  poolCourseId: z.string().uuid(),
});

export async function saveHighSchoolPlanSettingsAction(input: {
  studentUserId: string;
  trackName: string;
  graduationYear: number | null;
  serviceHoursTarget?: number | null;
  subjectTargets: SubjectTargets;
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = saveSettingsSchema.parse(input);
  const plan = await saveHighSchoolPlanSettings(session.userId, parsed);
  revalidatePlannerSurfaces();
  return plan;
}

export async function saveServiceHoursTargetAction(input: {
  studentUserId: string;
  serviceHoursTarget: number | null;
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = saveServiceTargetSchema.parse(input);
  const plan = await saveServiceHoursTargetForStudent(
    session.userId,
    parsed.studentUserId,
    parsed.serviceHoursTarget,
  );
  revalidatePlannerSurfaces();
  return plan;
}

export async function applyTrackPresetAction(input: {
  studentUserId: string;
  presetKey: TrackPresetKey;
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = applyPresetSchema.parse(input);
  const plan = await applyTrackPresetForStudent(
    session.userId,
    parsed.studentUserId,
    parsed.presetKey,
  );
  revalidatePlannerSurfaces();
  return plan;
}

export async function saveHighSchoolMilestonesAction(input: {
  studentUserId: string;
  milestones: PlanMilestone[];
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = saveMilestonesSchema.parse(input);
  const plan = await saveHighSchoolMilestones(session.userId, parsed);
  revalidatePlannerSurfaces();
  return plan;
}

export async function addPlannedCourseAction(input: {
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
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = addPlannedCourseSchema.parse(input);
  const plan = await addPlannedCourseForStudent(session.userId, parsed);
  revalidatePlannerSurfaces();
  return plan;
}

export async function updatePlannedCourseAction(input: {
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
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = updatePlannedCourseSchema.parse(input);
  const plan = await updatePlannedCourseForStudent(session.userId, parsed);
  revalidatePlannerSurfaces();
  return plan;
}

export async function deletePlannedCourseAction(input: {
  studentUserId: string;
  plannedCourseId: string;
}): Promise<HighSchoolPlanRecord> {
  const session = await requireParent();
  const parsed = deletePlannedCourseSchema.parse(input);
  const plan = await deletePlannedCourseForStudent(
    session.userId,
    parsed.studentUserId,
    parsed.plannedCourseId,
  );
  revalidatePlannerSurfaces();
  return plan;
}

export async function createPoolCourseAction(input: {
  title: string;
  subjectArea: SubjectAreaKey;
  defaultCredits: number;
  recommendedGrade: PlanGradeLevel | null;
  notes: string | null;
}): Promise<PoolCourse[]> {
  const session = await requireParent();
  const parsed = createPoolCourseSchema.parse(input);
  const pool = await createPoolCourseForHousehold(session.userId, parsed);
  revalidatePlannerSurfaces();
  return pool;
}

export async function deletePoolCourseAction(input: {
  poolCourseId: string;
}): Promise<PoolCourse[]> {
  const session = await requireParent();
  const parsed = deletePoolCourseSchema.parse(input);
  const pool = await deletePoolCourseForHousehold(
    session.userId,
    parsed.poolCourseId,
  );
  revalidatePlannerSurfaces();
  return pool;
}
