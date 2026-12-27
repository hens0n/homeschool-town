import type { Weekday } from "@/domain/course-options";

export type CourseEnrollmentItem = {
  id: string;
  courseId: string;
  studentUserId: string;
  studentName: string;
  schoolYearId: string;
  schoolYearName: string;
  schoolYearStartDate: string;
  status: string;
};

export type ParentCourseListItem = {
  id: string;
  title: string;
  dailyOrder: number;
  color: string;
  studentName: string | null;
  enrollmentsSummary: string | null;
};

export type CourseResourceItem = {
  title: string;
  type: string;
  relatesTo: string;
  url: string;
};

export type ParentCourseDetail = {
  id: string;
  title: string;
  studentName: string | null;
  studentUserId: string | null;
  status: string;
  gradeScale: string;
  dailyOrder: number;
  color: string;
  changeScheduleAfterStarting: boolean;
  startDate: string | null;
  scheduleType: string;
  scheduleDays: Weekday[];
  lessonsPerDay: number;
  reportPeriodType: string;
  manuallyManageDates: boolean;
  reportPeriodEndDates: string[];
  productExpiresAt: string | null;
  teacherName: string | null;
  teacherBio: string | null;
  courseInfo: string | null;
  resources: CourseResourceItem[];
};

export type ParentLessonListItem = {
  id: string;
  title: string;
  dueLabel: string | null;
  dueDate: string | null;
  sortOrder: number;
  progressPercent: number | null;
};

export type ParentLessonDetail = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  overview: string | null;
};

export type ParentLessonAssignmentItem = {
  id: string;
  lessonId: string;
  title: string;
  gradebookTitle: string | null;
  sortOrder: number;
  expectedDurationSeconds: number | null;
  flow: "OnlineAssessment" | "EcontentTask" | "Other";
  weightCategory?: string | null;
  takingId: string | null;
  status: string | null;
  graded: boolean;
  completedDate: string | null;
  action?: { href: string; label: string };
};

export type LessonDetail = ParentLessonDetail;

export type StudentCourseListItem = {
  id: string;
  title: string;
};

export type UpdateCourseOptionsInput = {
  title: string;
  studentUserId: string | null;
  gradeScale?: "10-point" | "7-point";
  dailyOrder?: number;
  color?: string;
  changeScheduleAfterStarting?: boolean;
  startDate?: string | null;
  scheduleType?: string;
  scheduleDays?: Weekday[];
  lessonsPerDay?: number;
  reportPeriodType?: string;
  manuallyManageDates?: boolean;
  reportPeriodEndDates?: string[];
  productExpiresAt?: string | null;
};
