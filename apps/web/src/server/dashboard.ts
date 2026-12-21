import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { assignmentTakings, assignments, lessons } from "@/db/schema";
import { countLateLessons } from "@/domain/alerts";
import { formatISODate } from "@/domain/calendar";
import {
  lessonProgressPercent,
  sortLessonsByOrder,
  takingCountsTowardLessonProgress,
} from "@/domain/courses";
import {
  addDaysISO,
  buildStudentSnapshot,
  courseProgressOverviewRow,
  selectUpcomingEvents,
  selectUpcomingLessons,
  type StudentSnapshotRow,
} from "@/domain/dashboard";
import type { NoteItem } from "@/domain/notes";
import {
  listTakingsForParentByTabs,
  type ParentTakingListItem,
} from "@/server/assignments";
import {
  listCalendarEvents,
  listCalendarEventsForStudent,
  type CalendarEventChip,
} from "@/server/calendar";
import {
  loadScheduledDueDateMap,
  resolveHouseholdCourseStudents,
  resolveLessonDueDate,
  resolveStudentEffectiveCourses,
} from "@/server/course-enrollments";
import {
  listGradebookCourses,
  listGradebookCoursesForStudent,
} from "@/server/gradebook";
import {
  listLibraryBooksForUser,
  type EnrichedLibraryBook,
} from "@/server/library";
import { listNotesForUser } from "@/server/notes";
import { getSessionUser, listHouseholdStudents } from "@/server/profile";
import {
  listAllAssignmentsForStudentByTabs,
  type StudentAllAssignmentItem,
} from "@/server/student-assignments";

export type DashboardCourseProgress = ReturnType<
  typeof courseProgressOverviewRow
>;

export type DashboardUpcomingLesson = {
  id: string;
  title: string;
  courseTitle: string;
  href: string;
  dueDate: string;
};

export type DashboardReadingItem = {
  id: string;
  title: string;
  subject: string;
  lastPage: number;
  pageCount: number;
  readSeconds: number;
  href: string;
};

type LessonProgressEntry = {
  id: string;
  title: string;
  courseId: string;
  sortOrder: number;
  dueLabel: string | null;
  dueDate: string | null;
  progressPercent: number | null;
};

async function loadBatchedCourseLessons(
  courseEntries: ReadonlyArray<{ courseId: string; studentUserId: string }>,
): Promise<Map<string, LessonProgressEntry[]>> {
  const result = new Map<string, LessonProgressEntry[]>();
  if (courseEntries.length === 0) return result;

  const courseIds = [...new Set(courseEntries.map((e) => e.courseId))];
  const studentIds = [...new Set(courseEntries.map((e) => e.studentUserId))];

  const [lessonRows, takingRows] = await Promise.all([
    db
      .select({
        id: lessons.id,
        title: lessons.title,
        courseId: lessons.courseId,
        sortOrder: lessons.sortOrder,
        dueLabel: lessons.dueLabel,
        dueDate: lessons.dueDate,
      })
      .from(lessons)
      .where(inArray(lessons.courseId, courseIds)),
    db
      .select({
        lessonId: assignments.lessonId,
        studentUserId: assignmentTakings.studentUserId,
        status: assignmentTakings.status,
        graded: assignmentTakings.graded,
      })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .where(
        and(
          inArray(assignments.courseId, courseIds),
          inArray(assignmentTakings.studentUserId, studentIds),
        ),
      ),
  ]);

  const scheduledMap = await loadScheduledDueDateMap(
    lessonRows.map((l) => l.id),
    studentIds,
  );

  const lessonsByCourse = new Map<string, typeof lessonRows>();
  for (const lesson of lessonRows) {
    const list = lessonsByCourse.get(lesson.courseId) ?? [];
    list.push(lesson);
    lessonsByCourse.set(lesson.courseId, list);
  }

  const takingsByLessonStudent = new Map<
    string,
    Array<{ status: string; graded: boolean }>
  >();
  for (const taking of takingRows) {
    if (!taking.lessonId) continue;
    const key = `${taking.lessonId}:${taking.studentUserId}`;
    const list = takingsByLessonStudent.get(key) ?? [];
    list.push({ status: taking.status, graded: taking.graded });
    takingsByLessonStudent.set(key, list);
  }

  for (const entry of courseEntries) {
    const key = `${entry.courseId}:${entry.studentUserId}`;
    if (result.has(key)) continue;
    const sorted = sortLessonsByOrder(lessonsByCourse.get(entry.courseId) ?? []);
    result.set(
      key,
      sorted.map((lesson) => {
        const lt =
          takingsByLessonStudent.get(`${lesson.id}:${entry.studentUserId}`) ??
          [];
        const doneCount = lt.filter(takingCountsTowardLessonProgress).length;
        return {
          id: lesson.id,
          title: lesson.title,
          courseId: lesson.courseId,
          sortOrder: lesson.sortOrder,
          dueLabel: lesson.dueLabel,
          dueDate: resolveLessonDueDate(
            lesson.id,
            entry.studentUserId,
            lesson.dueDate,
            scheduledMap,
          ),
          progressPercent: lessonProgressPercent(doneCount, lt.length),
        };
      }),
    );
  }

  return result;
}

export async function loadParentDashboardOverview(
  parentUserId: string,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<{
  ready: ParentTakingListItem[];
  completed: ParentTakingListItem[];
  future: ParentTakingListItem[];
  late: ParentTakingListItem[];
  courses: DashboardCourseProgress[];
  upcoming: DashboardUpcomingLesson[];
  snapshots: StudentSnapshotRow[];
}> {
  const [parent, students, takingsByTab, gradeCards] = await Promise.all([
    getSessionUser(parentUserId),
    listHouseholdStudents(parentUserId),
    listTakingsForParentByTabs(
      parentUserId,
      ["ready_for_review", "completed", "future", "late"],
      studentUserId,
      todayISO,
    ),
    listGradebookCourses(parentUserId, studentUserId),
  ]);

  if (!parent || parent.role !== "parent") {
    return {
      ready: takingsByTab.ready_for_review,
      completed: takingsByTab.completed,
      future: takingsByTab.future,
      late: takingsByTab.late,
      courses: [],
      upcoming: [],
      snapshots: [],
    };
  }

  const courseEntries = await resolveHouseholdCourseStudents(
    parent.householdId,
    { studentUserId },
  );
  const lessonsByCourseStudent = await loadBatchedCourseLessons(courseEntries);

  const gradeByCourseStudent = new Map(
    gradeCards.map((card) => [`${card.id}:${card.studentName}`, card]),
  );

  const courseProgress: DashboardCourseProgress[] = [];
  const upcoming: DashboardUpcomingLesson[] = [];
  const seenCourseCards = new Set<string>();

  for (const entry of courseEntries) {
    const lessonList =
      lessonsByCourseStudent.get(`${entry.courseId}:${entry.studentUserId}`) ??
      [];
    const grade = gradeByCourseStudent.get(
      `${entry.courseId}:${entry.studentName}`,
    );

    const cardKey = `${entry.courseId}:${entry.studentUserId}`;
    if (!seenCourseCards.has(cardKey)) {
      seenCourseCards.add(cardKey);
      courseProgress.push(
        courseProgressOverviewRow({
          id: entry.courseId,
          title: entry.courseTitle,
          studentName: entry.studentName,
          lessons: lessonList,
          gradePercent: grade?.currentGradePercent ?? null,
        }),
      );
    }

    for (const lesson of selectUpcomingLessons(lessonList, todayISO)) {
      if (!lesson.dueDate) continue;
      upcoming.push({
        id: lesson.id,
        title: lesson.title,
        courseTitle: entry.courseTitle,
        href: `/courses/${entry.courseId}/${lesson.id}`,
        dueDate: lesson.dueDate,
      });
    }
  }

  upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const targetStudents = studentUserId
    ? students.filter((s) => s.id === studentUserId)
    : students;

  const readyCountByStudentName = new Map<string, number>();
  for (const taking of takingsByTab.ready_for_review) {
    readyCountByStudentName.set(
      taking.studentName,
      (readyCountByStudentName.get(taking.studentName) ?? 0) + 1,
    );
  }

  const snapshots: StudentSnapshotRow[] = targetStudents.map((student) => {
    const studentEntries = courseEntries.filter(
      (e) => e.studentUserId === student.id,
    );
    const courseDetails = studentEntries.map((entry) => {
      const lessonList =
        lessonsByCourseStudent.get(
          `${entry.courseId}:${entry.studentUserId}`,
        ) ?? [];
      const grade = gradeByCourseStudent.get(
        `${entry.courseId}:${entry.studentName}`,
      );
      return {
        gradePercent: grade?.currentGradePercent ?? null,
        completedLessons: lessonList.filter((l) => l.progressPercent === 100)
          .length,
        totalLessons: lessonList.length,
        lateCount: countLateLessons(lessonList, todayISO),
      };
    });

    const lateLessonCount = courseDetails.reduce(
      (sum, c) => sum + c.lateCount,
      0,
    );

    return buildStudentSnapshot({
      studentId: student.id,
      studentName: student.name,
      courses: courseDetails,
      readyForReviewCount: readyCountByStudentName.get(student.name) ?? 0,
      lateLessonCount,
    });
  });

  return {
    ready: takingsByTab.ready_for_review,
    completed: takingsByTab.completed,
    future: takingsByTab.future,
    late: takingsByTab.late,
    courses: courseProgress,
    upcoming,
    snapshots,
  };
}

export async function listCourseProgressOverview(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<DashboardCourseProgress[]> {
  const overview = await loadParentDashboardOverview(
    parentUserId,
    studentUserId,
  );
  return overview.courses;
}

export async function loadStudentDashboardOverview(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<{
  courses: DashboardCourseProgress[];
  upcoming: DashboardUpcomingLesson[];
  completed: StudentAllAssignmentItem[];
  future: StudentAllAssignmentItem[];
  late: StudentAllAssignmentItem[];
}> {
  const [courseEntries, gradeCards, assignmentsByTab] = await Promise.all([
    resolveStudentEffectiveCourses(studentUserId),
    listGradebookCoursesForStudent(studentUserId),
    listAllAssignmentsForStudentByTabs(
      studentUserId,
      ["completed", "future", "late"],
      todayISO,
    ),
  ]);

  const lessonsByCourseStudent = await loadBatchedCourseLessons(courseEntries);
  const gradeByCourseId = new Map(gradeCards.map((card) => [card.id, card]));

  const courseProgress: DashboardCourseProgress[] = [];
  const upcoming: DashboardUpcomingLesson[] = [];

  for (const entry of courseEntries) {
    const lessonList =
      lessonsByCourseStudent.get(`${entry.courseId}:${entry.studentUserId}`) ??
      [];
    const grade = gradeByCourseId.get(entry.courseId);
    courseProgress.push(
      courseProgressOverviewRow({
        id: entry.courseId,
        title: entry.courseTitle,
        studentName: grade?.studentName ?? entry.studentName,
        lessons: lessonList,
        gradePercent: grade?.currentGradePercent ?? null,
        hrefPrefix: "/student/courses",
      }),
    );

    for (const lesson of selectUpcomingLessons(lessonList, todayISO)) {
      if (!lesson.dueDate) continue;
      upcoming.push({
        id: lesson.id,
        title: lesson.title,
        courseTitle: entry.courseTitle,
        href: `/courses/${entry.courseId}/${lesson.id}`,
        dueDate: lesson.dueDate,
      });
    }
  }

  upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    courses: courseProgress,
    upcoming,
    completed: assignmentsByTab.completed,
    future: assignmentsByTab.future,
    late: assignmentsByTab.late,
  };
}

export async function listUpcomingEventsForParent(
  parentUserId: string,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<CalendarEventChip[]> {
  const endISO = addDaysISO(todayISO, 14);
  const events = await listCalendarEvents(
    parentUserId,
    todayISO,
    endISO,
    studentUserId,
  );
  return selectUpcomingEvents(events, todayISO, 5);
}

export async function listUpcomingEventsForStudent(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<CalendarEventChip[]> {
  const endISO = addDaysISO(todayISO, 14);
  const events = await listCalendarEventsForStudent(
    studentUserId,
    todayISO,
    endISO,
  );
  return selectUpcomingEvents(events, todayISO, 5);
}

const DEFAULT_BOOK_PAGE_COUNT = 120;

function toReadingItem(book: EnrichedLibraryBook): DashboardReadingItem {
  return {
    id: book.id,
    title: book.title,
    subject: book.subject,
    lastPage: book.lastPage,
    pageCount: DEFAULT_BOOK_PAGE_COUNT,
    readSeconds: book.readSeconds,
    href: `/etextbooks/reader/${book.id}`,
  };
}

export async function listReadingListForParent(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<DashboardReadingItem[]> {
  const books = await listLibraryBooksForUser(parentUserId);
  const assigned = books.filter((book) => {
    if (book.assignedStudentIds.length === 0) return false;
    if (studentUserId) {
      return book.assignedStudentIds.includes(studentUserId);
    }
    return true;
  });
  return assigned.slice(0, 4).map(toReadingItem);
}

export async function listReadingListForStudent(
  studentUserId: string,
): Promise<DashboardReadingItem[]> {
  const books = await listLibraryBooksForUser(studentUserId);
  const assigned = books.filter((book) =>
    book.assignedStudentIds.includes(studentUserId),
  );
  return assigned.slice(0, 4).map(toReadingItem);
}

export async function listRecentNotesForDashboard(
  userId: string,
  limit = 4,
): Promise<NoteItem[]> {
  const allNotes = await listNotesForUser(userId);
  return allNotes.slice(0, limit);
}
