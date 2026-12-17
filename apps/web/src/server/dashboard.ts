import { countLateLessons } from "@/domain/alerts";
import { formatISODate } from "@/domain/calendar";
import {
  addDaysISO,
  buildStudentSnapshot,
  courseProgressOverviewRow,
  selectUpcomingEvents,
  selectUpcomingLessons,
  type StudentSnapshotRow,
} from "@/domain/dashboard";
import type { NoteItem } from "@/domain/notes";
import { listTakingsForParent } from "@/server/assignments";
import {
  listCalendarEvents,
  listCalendarEventsForStudent,
  type CalendarEventChip,
} from "@/server/calendar";
import {
  listCoursesForParent,
  listCoursesForStudent,
  listLessonsForCourse,
  listLessonsForStudentCourse,
} from "@/server/courses";
import {
  getGradebookCourse,
  getGradebookCourseForStudent,
} from "@/server/gradebook";
import {
  listLibraryBooksForUser,
  type EnrichedLibraryBook,
} from "@/server/library";
import { listNotesForUser } from "@/server/notes";
import { listHouseholdStudents } from "@/server/profile";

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

export async function listCourseProgressOverview(
  parentUserId: string,
  studentUserId?: string | null,
): Promise<DashboardCourseProgress[]> {
  const courses = await listCoursesForParent(parentUserId, studentUserId);
  return Promise.all(
    courses.map(async (course) => {
      const [lessons, grade] = await Promise.all([
        listLessonsForCourse(parentUserId, course.id),
        getGradebookCourse(parentUserId, course.id),
      ]);
      return courseProgressOverviewRow({
        id: course.id,
        title: course.title,
        studentName: course.studentName ?? "Unassigned",
        lessons,
        gradePercent: grade?.currentGradePercent ?? null,
      });
    }),
  );
}

export async function listUpcomingLessonsForParent(
  parentUserId: string,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<DashboardUpcomingLesson[]> {
  const courses = await listCoursesForParent(parentUserId, studentUserId);
  const rows: DashboardUpcomingLesson[] = [];
  for (const course of courses) {
    const lessons = await listLessonsForCourse(parentUserId, course.id);
    for (const lesson of selectUpcomingLessons(lessons, todayISO)) {
      if (!lesson.dueDate) continue;
      rows.push({
        id: lesson.id,
        title: lesson.title,
        courseTitle: course.title,
        href: `/courses/${course.id}/${lesson.id}`,
        dueDate: lesson.dueDate,
      });
    }
  }
  return rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function listCourseProgressOverviewForStudent(
  studentUserId: string,
): Promise<DashboardCourseProgress[]> {
  const courses = await listCoursesForStudent(studentUserId);
  return Promise.all(
    courses.map(async (course) => {
      const [lessons, grade] = await Promise.all([
        listLessonsForStudentCourse(studentUserId, course.id),
        getGradebookCourseForStudent(studentUserId, course.id),
      ]);
      return courseProgressOverviewRow({
        id: course.id,
        title: course.title,
        studentName: grade?.studentName ?? "",
        lessons,
        gradePercent: grade?.currentGradePercent ?? null,
        hrefPrefix: "/student/courses",
      });
    }),
  );
}

export async function listUpcomingLessonsForStudent(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
): Promise<DashboardUpcomingLesson[]> {
  const courses = await listCoursesForStudent(studentUserId);
  const rows: DashboardUpcomingLesson[] = [];
  for (const course of courses) {
    const lessons = await listLessonsForStudentCourse(studentUserId, course.id);
    for (const lesson of selectUpcomingLessons(lessons, todayISO)) {
      if (!lesson.dueDate) continue;
      rows.push({
        id: lesson.id,
        title: lesson.title,
        courseTitle: course.title,
        href: `/courses/${course.id}/${lesson.id}`,
        dueDate: lesson.dueDate,
      });
    }
  }
  return rows.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export async function listStudentSnapshotsForParent(
  parentUserId: string,
  studentUserId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<StudentSnapshotRow[]> {
  const students = await listHouseholdStudents(parentUserId);
  const targetStudents = studentUserId
    ? students.filter((s) => s.id === studentUserId)
    : students;

  return Promise.all(
    targetStudents.map(async (student) => {
      const [ready, courses] = await Promise.all([
        listTakingsForParent(parentUserId, "ready_for_review", student.id),
        listCoursesForParent(parentUserId, student.id),
      ]);
      const courseDetails = await Promise.all(
        courses.map(async (course) => {
          const [lessons, grade] = await Promise.all([
            listLessonsForCourse(parentUserId, course.id),
            getGradebookCourse(parentUserId, course.id),
          ]);
          return {
            gradePercent: grade?.currentGradePercent ?? null,
            completedLessons: lessons.filter((l) => l.progressPercent === 100)
              .length,
            totalLessons: lessons.length,
            lateCount: countLateLessons(lessons, todayISO),
          };
        }),
      );
      const lateLessonCount = courseDetails.reduce(
        (sum, c) => sum + c.lateCount,
        0,
      );
      return buildStudentSnapshot({
        studentId: student.id,
        studentName: student.name,
        courses: courseDetails,
        readyForReviewCount: ready.length,
        lateLessonCount,
      });
    }),
  );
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
