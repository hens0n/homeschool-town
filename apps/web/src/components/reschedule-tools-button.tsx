"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CalendarCourseOption } from "@/server/calendar";
import { rescheduleToolsAction } from "@/server/calendar-actions";

type StudentOption = {
  id: string;
  name: string;
};

type ToolKey =
  | "hub"
  | "catch_up"
  | "shift_early"
  | "non_school_day"
  | "shift_course";

type RescheduleToolsButtonProps = {
  defaultDate: string;
  students: StudentOption[];
  courses: CalendarCourseOption[];
  defaultStudentId?: string | null;
};

export function RescheduleToolsButton({
  defaultDate,
  students,
  courses,
  defaultStudentId,
}: RescheduleToolsButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tool, setTool] = useState<ToolKey>("hub");
  const [studentId, setStudentId] = useState(
    defaultStudentId ?? students[0]?.id ?? "",
  );
  const [targetDate, setTargetDate] = useState(defaultDate);
  const [catchUpAck, setCatchUpAck] = useState(false);
  const [selectedCourseIds, setSelectedCourseIds] = useState<string[]>([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [courseId, setCourseId] = useState("");
  const [startDate, setStartDate] = useState(defaultDate);
  const [destinationDate, setDestinationDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const studentCourses = courses.filter((c) => c.studentUserId === studentId);

  function openHub() {
    setTool("hub");
    setStudentId(defaultStudentId ?? students[0]?.id ?? "");
    setTargetDate(defaultDate);
    setCatchUpAck(false);
    setSelectedCourseIds([]);
    setFromDate("");
    setToDate("");
    setCourseId("");
    setStartDate(defaultDate);
    setDestinationDate("");
    setError(null);
    setOpen(true);
  }

  function handleStudentChange(nextStudentId: string) {
    setStudentId(nextStudentId);
    setSelectedCourseIds([]);
    setCourseId("");
  }

  function toggleCourse(id: string) {
    setSelectedCourseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function selectTool(next: ToolKey) {
    setError(null);
    setCatchUpAck(false);
    setSelectedCourseIds([]);
    setFromDate("");
    setToDate("");
    setCourseId("");
    setTargetDate(defaultDate);
    setStartDate(defaultDate);
    setDestinationDate("");
    setTool(next);
  }

  function submitCatchUp(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !catchUpAck) return;
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleToolsAction({
          mode: "catch_up",
          studentUserId: studentId,
          targetDate,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lessons",
        );
      }
    });
  }

  function submitShiftEarly(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || selectedCourseIds.length === 0) return;
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleToolsAction({
          mode: "shift_early",
          studentUserId: studentId,
          courseIds: selectedCourseIds,
          targetDate,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lessons",
        );
      }
    });
  }

  function submitNonSchoolDay(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !fromDate || !toDate || selectedCourseIds.length === 0) {
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleToolsAction({
          mode: "non_school_day",
          studentUserId: studentId,
          courseIds: selectedCourseIds,
          fromDate,
          toDate,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lessons",
        );
      }
    });
  }

  function submitShiftCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!studentId || !courseId || !startDate || !destinationDate) return;
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleToolsAction({
          mode: "shift_course",
          studentUserId: studentId,
          courseId,
          startDate,
          destinationDate,
        });
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lessons",
        );
      }
    });
  }

  const dialogTitle =
    tool === "hub"
      ? "Reschedule Tools"
      : tool === "catch_up"
        ? "Catch Up All Late Lessons"
        : tool === "shift_early"
          ? "Shift Lessons Completed Early"
          : tool === "non_school_day"
            ? "Shift to a Non-School Day"
            : "Shift Course Lessons";

  return (
    <>
      <button
        type="button"
        onClick={openHub}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        Reschedule Tools
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={dialogTitle}
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-lg rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-lg font-semibold tracking-tight">
                {dialogTitle}
              </h2>
              {tool !== "hub" ? (
                <button
                  type="button"
                  onClick={() => selectTool("hub")}
                  className="text-xs font-medium text-black/60 hover:text-foreground dark:text-white/60"
                >
                  Back to Tools
                </button>
              ) : null}
            </div>

            {tool === "hub" ? (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-md border border-black/10 p-3 dark:border-white/15">
                  <div>
                    <p className="text-sm font-medium">
                      Catch Up All Late Lessons
                    </p>
                    <p className="text-xs text-black/60 dark:text-white/60">
                      Shift incomplete lessons before a target date forward to
                      catch up.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTool("catch_up")}
                    className="shrink-0 rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Catch Me Up
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-md border border-black/10 p-3 dark:border-white/15">
                  <div>
                    <p className="text-sm font-medium">
                      Shift Lessons Completed Early
                    </p>
                    <p className="text-xs text-black/60 dark:text-white/60">
                      Pull upcoming incomplete lessons earlier for selected
                      courses.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTool("shift_early")}
                    className="shrink-0 rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Shift Completed Lessons
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-md border border-black/10 p-3 dark:border-white/15">
                  <div>
                    <p className="text-sm font-medium">
                      Shift to a Non-School Day
                    </p>
                    <p className="text-xs text-black/60 dark:text-white/60">
                      Move lessons from one date to a new school day.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTool("non_school_day")}
                    className="shrink-0 rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Create New School Day
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-md border border-black/10 p-3 dark:border-white/15">
                  <div>
                    <p className="text-sm font-medium">Shift Course Lessons</p>
                    <p className="text-xs text-black/60 dark:text-white/60">
                      Move a course’s lessons starting from a date to a new
                      destination date.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTool("shift_course")}
                    className="shrink-0 rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Shift Lessons
                  </button>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}

            {tool === "catch_up" ? (
              <form onSubmit={submitCatchUp} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="catch-up-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="catch-up-student"
                    value={studentId}
                    onChange={(e) => handleStudentChange(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="catch-up-date"
                    className="block text-sm font-medium"
                  >
                    Target Date
                  </label>
                  <input
                    id="catch-up-date"
                    type="date"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>

                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={catchUpAck}
                    onChange={(e) => setCatchUpAck(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I understand that I am shifting all my course lessons
                  </span>
                </label>

                {error ? (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending || !catchUpAck || !studentId}
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                  >
                    Reschedule
                  </button>
                </div>
              </form>
            ) : null}

            {tool === "shift_early" ? (
              <form onSubmit={submitShiftEarly} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="shift-early-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="shift-early-student"
                    value={studentId}
                    onChange={(e) => handleStudentChange(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="shift-early-date"
                    className="block text-sm font-medium"
                  >
                    Target Date
                  </label>
                  <input
                    id="shift-early-date"
                    type="date"
                    required
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>

                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">
                    Shift Lessons From These Courses
                  </legend>
                  {studentCourses.length === 0 ? (
                    <p className="text-xs text-black/60 dark:text-white/60">
                      No courses assigned to this student.
                    </p>
                  ) : (
                    studentCourses.map((course) => (
                      <label
                        key={course.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={selectedCourseIds.includes(course.id)}
                          onChange={() => toggleCourse(course.id)}
                        />
                        <span>{course.title}</span>
                      </label>
                    ))
                  )}
                </fieldset>

                {error ? (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isPending || !studentId || selectedCourseIds.length === 0
                    }
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                  >
                    Reschedule
                  </button>
                </div>
              </form>
            ) : null}

            {tool === "non_school_day" ? (
              <form onSubmit={submitNonSchoolDay} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="nsd-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="nsd-student"
                    value={studentId}
                    onChange={(e) => handleStudentChange(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="nsd-from-date"
                      className="block text-sm font-medium"
                    >
                      Shift Lessons From
                    </label>
                    <input
                      id="nsd-from-date"
                      type="date"
                      required
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="nsd-to-date"
                      className="block text-sm font-medium"
                    >
                      To This New School Day
                    </label>
                    <input
                      id="nsd-to-date"
                      type="date"
                      required
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    />
                  </div>
                </div>

                {!fromDate || !toDate ? (
                  <p className="text-xs text-black/60 dark:text-white/60">
                    Please select a start date and the new school date before
                    choosing courses.
                  </p>
                ) : (
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">Courses</legend>
                    {studentCourses.map((course) => (
                      <label
                        key={course.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={selectedCourseIds.includes(course.id)}
                          onChange={() => toggleCourse(course.id)}
                        />
                        <span>{course.title}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                {error ? (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isPending ||
                      !studentId ||
                      !fromDate ||
                      !toDate ||
                      selectedCourseIds.length === 0
                    }
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                  >
                    Reschedule
                  </button>
                </div>
              </form>
            ) : null}

            {tool === "shift_course" ? (
              <form onSubmit={submitShiftCourse} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="shift-course-student"
                    className="block text-sm font-medium"
                  >
                    Student
                  </label>
                  <select
                    id="shift-course-student"
                    value={studentId}
                    onChange={(e) => handleStudentChange(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                </div>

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
                    onChange={(e) => setCourseId(e.target.value)}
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
                      onChange={(e) => setStartDate(e.target.value)}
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
                      onChange={(e) => setDestinationDate(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    />
                  </div>
                </div>

                {error ? (
                  <p className="text-sm text-red-600 dark:text-red-400">
                    {error}
                  </p>
                ) : null}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      isPending ||
                      !studentId ||
                      !courseId ||
                      !startDate ||
                      !destinationDate
                    }
                    className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                  >
                    Reschedule
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
