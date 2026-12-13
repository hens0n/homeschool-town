import { courseProgressOverviewRow } from "@/domain/dashboard";
import { selectUpcomingLessons } from "@/domain/dashboard";
import { formatISODate } from "@/domain/calendar";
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
