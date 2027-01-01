export type CalendarLessonChip = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  courseColor: string;
  courseDailyOrder: number;
  dueDate: string;
  dueLabel: string | null;
  href: string;
  skipped: boolean;
  estimatedMinutes: number;
};

export type CalendarEventChip = {
  id: string;
  title: string;
  eventDate: string;
  studentUserId: string | null;
};

export type CalendarCourseOption = {
  id: string;
  title: string;
  studentUserId: string;
};

export type RescheduleInput =
  | {
      mode: "catch_up";
      studentUserId: string;
      targetDate: string;
    }
  | {
      mode: "shift_early";
      studentUserId: string;
      courseIds: string[];
      targetDate: string;
    }
  | {
      mode: "non_school_day";
      studentUserId: string;
      courseIds: string[];
      fromDate: string;
      toDate: string;
    }
  | {
      mode: "shift_course";
      studentUserId: string;
      courseId: string;
      startDate: string;
      destinationDate: string;
    };
