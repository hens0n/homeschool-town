import path from "node:path";
import { config } from "dotenv";
import { eq, inArray } from "drizzle-orm";
import { hashPassword } from "@/auth/password";
import { db } from "./client";
import {
  assignmentTakings,
  assignments,
  calendarEvents,
  courseEnrollments,
  courseGradeSettings,
  courses,
  gradeLines,
  households,
  lessonSchedules,
  lessons,
  noteTagLinks,
  noteTags,
  notes,
  questions,
  schoolYears,
  studentAnswers,
  users,
} from "./schema";

config({ path: path.resolve(process.cwd(), ".env.local") });

export const FIXTURE = {
  parentEmail: "parent@example.com",
  parentPassword: "password123",
  studentEmail: "student@example.com",
  studentPassword: "student123",
  student2Email: "student2@example.com",
  student2Password: "student123",
  studentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  student2Id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  answeredTakingId: "11111111-1111-4111-8111-111111111111",
  skippedTakingId: "22222222-2222-4222-8222-222222222222",
  incompleteTakingId: "55555555-5555-4555-8555-555555555555",
  gradedTakingId: "66666666-6666-4666-8666-666666666666",
  courseId: "33333333-3333-4333-8333-333333333333",
  course2Id: "33333333-3333-4333-8333-333333333334",
  lesson1Id: "44444444-4444-4444-8444-444444444441",
  lesson2Id: "44444444-4444-4444-8444-444444444442",
  lesson3Id: "44444444-4444-4444-8444-444444444443",
  lesson2Student2Id: "44444444-4444-4444-8444-444444444444",
  schoolYearId: "77777777-7777-4777-8777-777777777771",
  enrollment1Id: "88888888-8888-4888-8888-888888888881",
  enrollment2Id: "88888888-8888-4888-8888-888888888882",
} as const;

const FIXTURE_ACCOUNT = "fixture-household-001";

async function clearFixtureHousehold() {
  const existing = await db
    .select({ id: households.id })
    .from(households)
    .where(eq(households.accountNumber, FIXTURE_ACCOUNT));

  const householdId = existing[0]?.id;
  if (!householdId) return;

  const householdUsers = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.householdId, householdId));
  const userIds = householdUsers.map((u) => u.id);

  const householdCourses = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.householdId, householdId));
  const courseIds = householdCourses.map((c) => c.id);

  const householdAssignments =
    courseIds.length > 0
      ? await db
          .select({ id: assignments.id })
          .from(assignments)
          .where(inArray(assignments.courseId, courseIds))
      : [];
  const assignmentIds = householdAssignments.map((a) => a.id);

  const takings =
    assignmentIds.length > 0
      ? await db
          .select({ id: assignmentTakings.id })
          .from(assignmentTakings)
          .where(inArray(assignmentTakings.assignmentId, assignmentIds))
      : [];
  const takingIds = takings.map((t) => t.id);

  if (takingIds.length > 0) {
    await db
      .delete(gradeLines)
      .where(inArray(gradeLines.takingId, takingIds));
    await db
      .delete(studentAnswers)
      .where(inArray(studentAnswers.takingId, takingIds));
    await db
      .delete(assignmentTakings)
      .where(inArray(assignmentTakings.id, takingIds));
  }

  if (assignmentIds.length > 0) {
    await db
      .delete(questions)
      .where(inArray(questions.assignmentId, assignmentIds));
    await db
      .delete(assignments)
      .where(inArray(assignments.id, assignmentIds));
  }

  const householdNotes = await db
    .select({ id: notes.id })
    .from(notes)
    .where(eq(notes.householdId, householdId));
  const noteIds = householdNotes.map((n) => n.id);

  if (noteIds.length > 0) {
    await db
      .delete(noteTagLinks)
      .where(inArray(noteTagLinks.noteId, noteIds));
    await db.delete(notes).where(inArray(notes.id, noteIds));
  }

  await db.delete(noteTags).where(eq(noteTags.householdId, householdId));
  await db
    .delete(calendarEvents)
    .where(eq(calendarEvents.householdId, householdId));

  if (courseIds.length > 0) {
    await db
      .delete(courseEnrollments)
      .where(inArray(courseEnrollments.courseId, courseIds));
    await db
      .delete(courseGradeSettings)
      .where(inArray(courseGradeSettings.courseId, courseIds));
    await db.delete(lessons).where(inArray(lessons.courseId, courseIds));
    await db.delete(courses).where(inArray(courses.id, courseIds));
  }

  await db
    .delete(schoolYears)
    .where(eq(schoolYears.householdId, householdId));

  if (userIds.length > 0) {
    await db.delete(users).where(inArray(users.id, userIds));
  }

  await db.delete(households).where(eq(households.id, householdId));
}

async function seed() {
  await clearFixtureHousehold();

  const passwordHash = await hashPassword(FIXTURE.parentPassword);

  const [household] = await db
    .insert(households)
    .values({ name: "Example Household", accountNumber: FIXTURE_ACCOUNT })
    .returning();

  const [parent] = await db
    .insert(users)
    .values({
      householdId: household.id,
      role: "parent",
      name: "Parent User",
      email: FIXTURE.parentEmail,
      passwordHash,
      canGrade: true,
    })
    .returning();

  const [student] = await db
    .insert(users)
    .values({
      id: FIXTURE.studentId,
      householdId: household.id,
      role: "student",
      name: "Student User",
      email: FIXTURE.studentEmail,
      passwordHash: await hashPassword(FIXTURE.studentPassword),
      canGrade: false,
    })
    .returning();

  const [student2] = await db
    .insert(users)
    .values({
      id: FIXTURE.student2Id,
      householdId: household.id,
      role: "student",
      name: "Student Two",
      email: FIXTURE.student2Email,
      passwordHash: await hashPassword(FIXTURE.student2Password),
      canGrade: false,
    })
    .returning();

  const [schoolYear] = await db
    .insert(schoolYears)
    .values({
      id: FIXTURE.schoolYearId,
      householdId: household.id,
      name: "2026–2027",
      startDate: "2026-08-17",
      endDate: "2027-05-28",
      isActive: true,
    })
    .returning();

  const [course] = await db
    .insert(courses)
    .values({
      id: FIXTURE.courseId,
      householdId: household.id,
      studentUserId: student.id,
      title: "Geometry",
      status: "active",
      teacherName: "Mr. Alex Rivera, MEd",
      teacherBio:
        "Teaches secondary mathematics with a focus on geometric reasoning, proofs, and visual problem-solving.",
      courseInfo:
        "Geometry covers Euclidean concepts, parallel lines, triangles, quadrilaterals, circles, and coordinate geometry. Assessments include online quizzes, chapter tests, and quarterly exams.",
      resourcesJson: JSON.stringify([
        {
          title: "Geometry Formula Reference Sheet",
          type: "PDF",
          relatesTo: "Course Files",
          url: "#formula-sheet",
        },
        {
          title: "Proofs & Constructions Guide",
          type: "PDF",
          relatesTo: "Teacher Edition",
          url: "#proofs-guide",
        },
        {
          title: "Geometry Practice Videos",
          type: "Link",
          relatesTo: "Online Resources",
          url: "#practice-videos",
        },
      ]),
    })
    .returning();

  await db.insert(courses).values({
    id: FIXTURE.course2Id,
    householdId: household.id,
    studentUserId: student2.id,
    title: "Algebra",
  });

  await db.insert(lessons).values({
    id: FIXTURE.lesson2Student2Id,
    courseId: FIXTURE.course2Id,
    title: "Lesson 1 — Expressions",
    sortOrder: 1,
    dueLabel: "Day 1",
    dueDate: "2026-11-16",
  });

  await db.insert(lessons).values([
    {
      id: FIXTURE.lesson1Id,
      courseId: course.id,
      title: "Lesson 1 — Points and Lines",
      sortOrder: 1,
      dueLabel: "Day 1",
      dueDate: "2026-11-16",
      overview:
        "Identify points, lines, and planes. Review vocabulary before the quiz.",
      videoTitle: "Section 1.1 — Points, Lines, and Planes",
      videoDurationSeconds: 759,
    },
    {
      id: FIXTURE.lesson2Id,
      courseId: course.id,
      title: "Lesson 2 — Angles",
      sortOrder: 2,
      dueLabel: "Day 2",
      dueDate: "2026-11-17",
    },
    {
      id: FIXTURE.lesson3Id,
      courseId: course.id,
      title: "Lesson 3 — Triangles",
      sortOrder: 3,
      dueLabel: "Day 3",
      dueDate: "2026-11-18",
    },
  ]);

  await db.insert(courseEnrollments).values([
    {
      id: FIXTURE.enrollment1Id,
      courseId: course.id,
      studentUserId: student.id,
      schoolYearId: schoolYear.id,
      status: "active",
    },
    {
      id: FIXTURE.enrollment2Id,
      courseId: FIXTURE.course2Id,
      studentUserId: student2.id,
      schoolYearId: schoolYear.id,
      status: "active",
    },
  ]);

  await db.insert(lessonSchedules).values([
    {
      enrollmentId: FIXTURE.enrollment1Id,
      lessonId: FIXTURE.lesson1Id,
      dueDate: "2026-11-16",
      skipped: false,
    },
    {
      enrollmentId: FIXTURE.enrollment1Id,
      lessonId: FIXTURE.lesson2Id,
      dueDate: "2026-11-17",
      skipped: false,
    },
    {
      enrollmentId: FIXTURE.enrollment1Id,
      lessonId: FIXTURE.lesson3Id,
      dueDate: "2026-11-18",
      skipped: false,
    },
    {
      enrollmentId: FIXTURE.enrollment2Id,
      lessonId: FIXTURE.lesson2Student2Id,
      dueDate: "2026-11-16",
      skipped: false,
    },
  ]);

  const [answeredAssignment] = await db
    .insert(assignments)
    .values({
      courseId: course.id,
      lessonId: FIXTURE.lesson1Id,
      title: "Geometry Quiz (Answered)",
      sortOrder: 1,
      flow: "OnlineAssessment",
    })
    .returning();

  const [skippedAssignment] = await db
    .insert(assignments)
    .values({
      courseId: course.id,
      lessonId: FIXTURE.lesson1Id,
      title: "Geometry Quiz (Skipped)",
      sortOrder: 2,
      flow: "OnlineAssessment",
    })
    .returning();

  const questionRows = await db
    .insert(questions)
    .values(
      Array.from({ length: 6 }, (_, i) => ({
        assignmentId: answeredAssignment.id,
        sortOrder: i + 1,
        prompt: `Question ${i + 1}`,
        correctAnswer: `answer-${i + 1}`,
        pointsPossible: 1,
      })),
    )
    .returning();

  await db.insert(assignmentTakings).values({
    id: FIXTURE.answeredTakingId,
    assignmentId: answeredAssignment.id,
    studentUserId: student.id,
    status: "Done",
    graded: false,
    readyForReview: true,
    completedDate: "2026-11-16",
  });

  await db.insert(assignmentTakings).values({
    id: FIXTURE.skippedTakingId,
    assignmentId: skippedAssignment.id,
    studentUserId: student.id,
    status: "Skipped",
    graded: false,
    readyForReview: false,
  });

  const [incompleteAssignment] = await db
    .insert(assignments)
    .values({
      courseId: course.id,
      lessonId: FIXTURE.lesson2Id,
      title: "Geometry Quiz (Available)",
      sortOrder: 1,
      flow: "OnlineAssessment",
    })
    .returning();

  await db.insert(questions).values(
    Array.from({ length: 3 }, (_, i) => ({
      assignmentId: incompleteAssignment.id,
      sortOrder: i + 1,
      prompt: `Available Question ${i + 1}`,
      correctAnswer: `available-${i + 1}`,
      pointsPossible: 1,
    })),
  );

  await db.insert(assignmentTakings).values({
    id: FIXTURE.incompleteTakingId,
    assignmentId: incompleteAssignment.id,
    studentUserId: student.id,
    status: "Incomplete",
    graded: false,
    readyForReview: false,
  });

  const [gradedAssignment] = await db
    .insert(assignments)
    .values({
      courseId: course.id,
      lessonId: FIXTURE.lesson1Id,
      title: "Geometry Quiz (Graded)",
      sortOrder: 3,
      flow: "OnlineAssessment",
    })
    .returning();

  const gradedQuestions = await db
    .insert(questions)
    .values(
      Array.from({ length: 5 }, (_, i) => ({
        assignmentId: gradedAssignment.id,
        sortOrder: i + 1,
        prompt: `Graded Question ${i + 1}`,
        correctAnswer: `graded-${i + 1}`,
        pointsPossible: 1,
      })),
    )
    .returning();

  await db.insert(assignmentTakings).values({
    id: FIXTURE.gradedTakingId,
    assignmentId: gradedAssignment.id,
    studentUserId: student.id,
    status: "Done",
    graded: true,
    readyForReview: false,
    completedDate: "2026-11-16",
  });

  // 4/5 → Current Grade 80% B
  await db.insert(gradeLines).values(
    gradedQuestions.map((q, i) => ({
      takingId: FIXTURE.gradedTakingId,
      questionId: q.id,
      pointsEarned: i < 4 ? 1 : 0,
      isCorrect: i < 4,
    })),
  );

  const answerPattern = [true, false, true, false, false, true];
  await db.insert(studentAnswers).values(
    questionRows.map((q, i) => {
      const isCorrect = answerPattern[i];
      return {
        takingId: FIXTURE.answeredTakingId,
        questionId: q.id,
        value: isCorrect ? q.correctAnswer : `wrong-${i + 1}`,
        isCorrect,
      };
    }),
  );

  console.log("Seed complete", { parentId: parent.id, studentId: student.id });
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });