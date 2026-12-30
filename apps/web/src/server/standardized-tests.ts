import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  externalCourseRecords,
  externalReviewers,
  highSchoolPlans,
  households,
  standardizedTests,
} from "@/db/schema";
import {
  parseMilestones,
  type PlanMilestone,
} from "@/domain/high-school-planner";
import {
  parseSectionsJson,
  sumExternalCredits,
  summarizeStandardizedTests,
  type TestSectionScore,
} from "@/domain/standardized-tests";
import { isUuid } from "@/domain/uuid";
import { householdIdForParent } from "@/server/auth-context";
import {
  listHouseholdStudents,
  type HouseholdStudent,
} from "@/server/profile";

export type StandardizedTestDto = {
  id: string;
  studentUserId: string;
  examType: string;
  label: string;
  testDate: string;
  compositeScore: number | null;
  maxScore: number;
  targetScore: number | null;
  percentile: number | null;
  sections: TestSectionScore[];
  includeOnTranscript: boolean;
  notes: string | null;
};

export type ExternalCourseRecordDto = {
  id: string;
  studentUserId: string;
  courseTitle: string;
  providerName: string;
  recordType: string;
  subjectArea: string;
  gradeLevel: number | null;
  credits: number;
  honorsLevel: string;
  gradeDisplay: string;
  gpaPoints: number | null;
  includeOnTranscript: boolean;
  notes: string | null;
};

export type ExternalReviewerDto = {
  id: string;
  studentUserId: string | null;
  name: string;
  email: string | null;
  roleType: string;
  accessLevel: string;
  courseOrScope: string;
  reviewDate: string | null;
  status: string;
  notes: string | null;
};

export type StandardizedTestsHubData = {
  householdName: string;
  students: HouseholdStudent[];
  selectedStudent: HouseholdStudent | null;
  tests: StandardizedTestDto[];
  externalCourses: ExternalCourseRecordDto[];
  reviewers: ExternalReviewerDto[];
  summary: ReturnType<typeof summarizeStandardizedTests>;
  externalCreditsSummary: ReturnType<typeof sumExternalCredits>;
  testMilestones: PlanMilestone[];
};

const TEST_MILESTONE_IDS = new Set([
  "act-sat",
  "ccr-indicator",
  "civics-exam",
]);

function emptyHubData(
  householdName = "",
  students: HouseholdStudent[] = [],
): StandardizedTestsHubData {
  return {
    householdName,
    students,
    selectedStudent: null,
    tests: [],
    externalCourses: [],
    reviewers: [],
    summary: summarizeStandardizedTests([]),
    externalCreditsSummary: sumExternalCredits([]),
    testMilestones: [],
  };
}

export async function getStandardizedTestsHubData(
  parentUserId: string,
  preferredStudentId?: string | null,
): Promise<StandardizedTestsHubData> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return emptyHubData();

  const students = await listHouseholdStudents(parentUserId);
  if (students.length === 0) {
    const [household] = await db
      .select({ name: households.name })
      .from(households)
      .where(eq(households.id, householdId))
      .limit(1);
    return emptyHubData(household?.name ?? "", []);
  }

  const selectedStudent =
    (preferredStudentId && isUuid(preferredStudentId)
      ? students.find((s) => s.id === preferredStudentId)
      : undefined) ?? students[0];

  const [householdRows, testRows, externalCourseRows, reviewerRows, planRows] =
    await Promise.all([
      db
        .select({ name: households.name })
        .from(households)
        .where(eq(households.id, householdId))
        .limit(1),
      db
        .select({
          id: standardizedTests.id,
          studentUserId: standardizedTests.studentUserId,
          examType: standardizedTests.examType,
          label: standardizedTests.label,
          testDate: standardizedTests.testDate,
          compositeScore: standardizedTests.compositeScore,
          maxScore: standardizedTests.maxScore,
          targetScore: standardizedTests.targetScore,
          percentile: standardizedTests.percentile,
          sectionsJson: standardizedTests.sectionsJson,
          includeOnTranscript: standardizedTests.includeOnTranscript,
          notes: standardizedTests.notes,
        })
        .from(standardizedTests)
        .where(
          and(
            eq(standardizedTests.householdId, householdId),
            eq(standardizedTests.studentUserId, selectedStudent.id),
          ),
        )
        .orderBy(desc(standardizedTests.testDate), asc(standardizedTests.label)),
      db
        .select({
          id: externalCourseRecords.id,
          studentUserId: externalCourseRecords.studentUserId,
          courseTitle: externalCourseRecords.courseTitle,
          providerName: externalCourseRecords.providerName,
          recordType: externalCourseRecords.recordType,
          subjectArea: externalCourseRecords.subjectArea,
          gradeLevel: externalCourseRecords.gradeLevel,
          credits: externalCourseRecords.credits,
          honorsLevel: externalCourseRecords.honorsLevel,
          gradeDisplay: externalCourseRecords.gradeDisplay,
          gpaPoints: externalCourseRecords.gpaPoints,
          includeOnTranscript: externalCourseRecords.includeOnTranscript,
          notes: externalCourseRecords.notes,
        })
        .from(externalCourseRecords)
        .where(
          and(
            eq(externalCourseRecords.householdId, householdId),
            eq(externalCourseRecords.studentUserId, selectedStudent.id),
          ),
        )
        .orderBy(
          desc(externalCourseRecords.createdAt),
          asc(externalCourseRecords.courseTitle),
        ),
      db
        .select({
          id: externalReviewers.id,
          studentUserId: externalReviewers.studentUserId,
          name: externalReviewers.name,
          email: externalReviewers.email,
          roleType: externalReviewers.roleType,
          accessLevel: externalReviewers.accessLevel,
          courseOrScope: externalReviewers.courseOrScope,
          reviewDate: externalReviewers.reviewDate,
          status: externalReviewers.status,
          notes: externalReviewers.notes,
        })
        .from(externalReviewers)
        .where(
          and(
            eq(externalReviewers.householdId, householdId),
            or(
              eq(externalReviewers.studentUserId, selectedStudent.id),
              isNull(externalReviewers.studentUserId),
            ),
          ),
        )
        .orderBy(
          desc(externalReviewers.createdAt),
          asc(externalReviewers.name),
        ),
      db
        .select({ milestonesJson: highSchoolPlans.milestonesJson })
        .from(highSchoolPlans)
        .where(
          and(
            eq(highSchoolPlans.householdId, householdId),
            eq(highSchoolPlans.studentUserId, selectedStudent.id),
          ),
        )
        .limit(1),
    ]);

  const tests: StandardizedTestDto[] = testRows.map((row) => ({
    id: row.id,
    studentUserId: row.studentUserId,
    examType: row.examType,
    label: row.label,
    testDate: row.testDate,
    compositeScore: row.compositeScore,
    maxScore: row.maxScore,
    targetScore: row.targetScore,
    percentile: row.percentile,
    sections: parseSectionsJson(row.sectionsJson),
    includeOnTranscript: row.includeOnTranscript,
    notes: row.notes,
  }));

  const externalCourses: ExternalCourseRecordDto[] = externalCourseRows.map(
    (row) => ({
      id: row.id,
      studentUserId: row.studentUserId,
      courseTitle: row.courseTitle,
      providerName: row.providerName,
      recordType: row.recordType,
      subjectArea: row.subjectArea,
      gradeLevel: row.gradeLevel,
      credits: row.credits,
      honorsLevel: row.honorsLevel,
      gradeDisplay: row.gradeDisplay,
      gpaPoints: row.gpaPoints,
      includeOnTranscript: row.includeOnTranscript,
      notes: row.notes,
    }),
  );

  const reviewers: ExternalReviewerDto[] = reviewerRows.map((row) => ({
    id: row.id,
    studentUserId: row.studentUserId,
    name: row.name,
    email: row.email,
    roleType: row.roleType,
    accessLevel: row.accessLevel,
    courseOrScope: row.courseOrScope,
    reviewDate: row.reviewDate,
    status: row.status,
    notes: row.notes,
  }));

  const planRow = planRows[0];
  const testMilestones = planRow
    ? parseMilestones(planRow.milestonesJson).filter(
        (m) =>
          TEST_MILESTONE_IDS.has(m.id) ||
          m.category.toLowerCase().includes("test") ||
          m.category.toLowerCase().includes("alabama"),
      )
    : [];

  return {
    householdName: householdRows[0]?.name ?? "",
    students,
    selectedStudent,
    tests,
    externalCourses,
    reviewers,
    summary: summarizeStandardizedTests(tests),
    externalCreditsSummary: sumExternalCredits(externalCourses),
    testMilestones,
  };
}
