"use client";

import type { CalendarCourseOption } from "@/server/calendar";

export type StudentOption = {
  id: string;
  name: string;
};

export type ToolKey =
  | "hub"
  | "catch_up"
  | "shift_early"
  | "non_school_day"
  | "shift_course";

export function StudentSelect({
  id,
  students,
  value,
  onChange,
}: {
  id: string;
  students: StudentOption[];
  value: string;
  onChange: (nextStudentId: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        Student
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-md border border-border-strong bg-background px-3 py-1.5 text-sm"
      >
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CourseCheckboxList({
  legend,
  courses,
  selectedCourseIds,
  onToggleCourse,
  emptyLabel,
}: {
  legend: string;
  courses: CalendarCourseOption[];
  selectedCourseIds: string[];
  onToggleCourse: (courseId: string) => void;
  emptyLabel?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      {courses.length === 0 && emptyLabel ? (
        <p className="text-xs text-muted">{emptyLabel}</p>
      ) : (
        courses.map((course) => (
          <label key={course.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={selectedCourseIds.includes(course.id)}
              onChange={() => onToggleCourse(course.id)}
            />
            <span>{course.title}</span>
          </label>
        ))
      )}
    </fieldset>
  );
}

export function ToolFormFooter({
  error,
  submitDisabled,
  onCancel,
}: {
  error: string | null;
  submitDisabled: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : null}
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-muted"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitDisabled}
          className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
        >
          Reschedule
        </button>
      </div>
    </>
  );
}
