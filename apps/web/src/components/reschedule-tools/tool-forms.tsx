"use client";

import type { CalendarCourseOption } from "@/server/calendar";
import {
  CourseCheckboxList,
  StudentSelect,
  ToolFormFooter,
  type StudentOption,
} from "@/components/reschedule-tools/shared-fields";

export function CatchUpForm({
  students,
  studentId,
  onStudentChange,
  targetDate,
  onTargetDateChange,
  catchUpAck,
  onCatchUpAckChange,
  error,
  isPending,
  onSubmit,
  onCancel,
}: {
  students: StudentOption[];
  studentId: string;
  onStudentChange: (value: string) => void;
  targetDate: string;
  onTargetDateChange: (value: string) => void;
  catchUpAck: boolean;
  onCatchUpAckChange: (value: boolean) => void;
  error: string | null;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <StudentSelect
        id="catch-up-student"
        students={students}
        value={studentId}
        onChange={onStudentChange}
      />

      <div>
        <label htmlFor="catch-up-date" className="block text-sm font-medium">
          Target Date
        </label>
        <input
          id="catch-up-date"
          type="date"
          required
          value={targetDate}
          onChange={(e) => onTargetDateChange(e.target.value)}
          className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
        />
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={catchUpAck}
          onChange={(e) => onCatchUpAckChange(e.target.checked)}
          className="mt-0.5"
        />
        <span>I understand that I am shifting all my course lessons</span>
      </label>

      <ToolFormFooter
        error={error}
        submitDisabled={isPending || !catchUpAck || !studentId}
        onCancel={onCancel}
      />
    </form>
  );
}

export function ShiftEarlyForm({
  students,
  studentId,
  onStudentChange,
  targetDate,
  onTargetDateChange,
  studentCourses,
  selectedCourseIds,
  onToggleCourse,
  error,
  isPending,
  onSubmit,
  onCancel,
}: {
  students: StudentOption[];
  studentId: string;
  onStudentChange: (value: string) => void;
  targetDate: string;
  onTargetDateChange: (value: string) => void;
  studentCourses: CalendarCourseOption[];
  selectedCourseIds: string[];
  onToggleCourse: (courseId: string) => void;
  error: string | null;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <StudentSelect
        id="shift-early-student"
        students={students}
        value={studentId}
        onChange={onStudentChange}
      />

      <div>
        <label htmlFor="shift-early-date" className="block text-sm font-medium">
          Target Date
        </label>
        <input
          id="shift-early-date"
          type="date"
          required
          value={targetDate}
          onChange={(e) => onTargetDateChange(e.target.value)}
          className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
        />
      </div>

      <CourseCheckboxList
        legend="Shift Lessons From These Courses"
        courses={studentCourses}
        selectedCourseIds={selectedCourseIds}
        onToggleCourse={onToggleCourse}
        emptyLabel="No courses assigned to this student."
      />

      <ToolFormFooter
        error={error}
        submitDisabled={
          isPending || !studentId || selectedCourseIds.length === 0
        }
        onCancel={onCancel}
      />
    </form>
  );
}

export function NonSchoolDayForm({
  students,
  studentId,
  onStudentChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  studentCourses,
  selectedCourseIds,
  onToggleCourse,
  error,
  isPending,
  onSubmit,
  onCancel,
}: {
  students: StudentOption[];
  studentId: string;
  onStudentChange: (value: string) => void;
  fromDate: string;
  onFromDateChange: (value: string) => void;
  toDate: string;
  onToDateChange: (value: string) => void;
  studentCourses: CalendarCourseOption[];
  selectedCourseIds: string[];
  onToggleCourse: (courseId: string) => void;
  error: string | null;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <StudentSelect
        id="nsd-student"
        students={students}
        value={studentId}
        onChange={onStudentChange}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="nsd-from-date" className="block text-sm font-medium">
            Shift Lessons From
          </label>
          <input
            id="nsd-from-date"
            type="date"
            required
            value={fromDate}
            onChange={(e) => onFromDateChange(e.target.value)}
            className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </div>
        <div>
          <label htmlFor="nsd-to-date" className="block text-sm font-medium">
            To This New School Day
          </label>
          <input
            id="nsd-to-date"
            type="date"
            required
            value={toDate}
            onChange={(e) => onToDateChange(e.target.value)}
            className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </div>
      </div>

      {!fromDate || !toDate ? (
        <p className="text-xs text-black/60 dark:text-white/60">
          Please select a start date and the new school date before choosing
          courses.
        </p>
      ) : (
        <CourseCheckboxList
          legend="Courses"
          courses={studentCourses}
          selectedCourseIds={selectedCourseIds}
          onToggleCourse={onToggleCourse}
        />
      )}

      <ToolFormFooter
        error={error}
        submitDisabled={
          isPending ||
          !studentId ||
          !fromDate ||
          !toDate ||
          selectedCourseIds.length === 0
        }
        onCancel={onCancel}
      />
    </form>
  );
}

export function ShiftCourseForm({
  students,
  studentId,
  onStudentChange,
  studentCourses,
  courseId,
  onCourseIdChange,
  startDate,
  onStartDateChange,
  destinationDate,
  onDestinationDateChange,
  error,
  isPending,
  onSubmit,
  onCancel,
}: {
  students: StudentOption[];
  studentId: string;
  onStudentChange: (value: string) => void;
  studentCourses: CalendarCourseOption[];
  courseId: string;
  onCourseIdChange: (value: string) => void;
  startDate: string;
  onStartDateChange: (value: string) => void;
  destinationDate: string;
  onDestinationDateChange: (value: string) => void;
  error: string | null;
  isPending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="mt-4 space-y-4">
      <StudentSelect
        id="shift-course-student"
        students={students}
        value={studentId}
        onChange={onStudentChange}
      />

      <div>
        <label
          htmlFor="shift-course-select"
          className="block text-sm font-medium"
        >
          Course
        </label>
        <select
          id="shift-course-select"
          value={courseId}
          onChange={(e) => onCourseIdChange(e.target.value)}
          className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
        >
          <option value="">Select a course</option>
          {studentCourses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="shift-course-start"
            className="block text-sm font-medium"
          >
            Start Date
          </label>
          <input
            id="shift-course-start"
            type="date"
            required
            value={startDate}
            onChange={(e) => onStartDateChange(e.target.value)}
            className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </div>
        <div>
          <label
            htmlFor="shift-course-dest"
            className="block text-sm font-medium"
          >
            Destination Date
          </label>
          <input
            id="shift-course-dest"
            type="date"
            required
            value={destinationDate}
            onChange={(e) => onDestinationDateChange(e.target.value)}
            className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
          />
        </div>
      </div>

      <ToolFormFooter
        error={error}
        submitDisabled={
          isPending || !studentId || !courseId || !startDate || !destinationDate
        }
        onCancel={onCancel}
      />
    </form>
  );
}
