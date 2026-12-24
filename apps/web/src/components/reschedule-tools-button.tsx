"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type {
  StudentOption,
  ToolKey,
} from "@/components/reschedule-tools/shared-fields";
import {
  CatchUpForm,
  NonSchoolDayForm,
  ShiftCourseForm,
  ShiftEarlyForm,
} from "@/components/reschedule-tools/tool-forms";
import { ToolHub } from "@/components/reschedule-tools/tool-hub";
import type { CalendarCourseOption } from "@/server/calendar";
import { rescheduleToolsAction } from "@/server/calendar-actions";

type RescheduleToolsButtonProps = {
  defaultDate: string;
  students: StudentOption[];
  courses: CalendarCourseOption[];
  defaultStudentId?: string | null;
};

const DIALOG_TITLES: Record<ToolKey, string> = {
  hub: "Reschedule Tools",
  catch_up: "Catch Up All Late Lessons",
  shift_early: "Shift Lessons Completed Early",
  non_school_day: "Shift to a Non-School Day",
  shift_course: "Shift Course Lessons",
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

  function resetFields(nextStudentId?: string) {
    if (nextStudentId !== undefined) {
      setStudentId(nextStudentId);
    }
    setCatchUpAck(false);
    setSelectedCourseIds([]);
    setFromDate("");
    setToDate("");
    setCourseId("");
    setTargetDate(defaultDate);
    setStartDate(defaultDate);
    setDestinationDate("");
    setError(null);
  }

  function openHub() {
    setTool("hub");
    resetFields(defaultStudentId ?? students[0]?.id ?? "");
    setOpen(true);
  }

  function selectTool(next: ToolKey) {
    resetFields();
    setTool(next);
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

  function runReschedule(
    payload: Parameters<typeof rescheduleToolsAction>[0],
  ) {
    setError(null);
    startTransition(async () => {
      try {
        await rescheduleToolsAction(payload);
        setOpen(false);
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not reschedule lessons",
        );
      }
    });
  }

  const dialogTitle = DIALOG_TITLES[tool];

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
              <ToolHub
                onSelectTool={selectTool}
                onClose={() => setOpen(false)}
              />
            ) : null}

            {tool === "catch_up" ? (
              <CatchUpForm
                students={students}
                studentId={studentId}
                onStudentChange={handleStudentChange}
                targetDate={targetDate}
                onTargetDateChange={setTargetDate}
                catchUpAck={catchUpAck}
                onCatchUpAckChange={setCatchUpAck}
                error={error}
                isPending={isPending}
                onCancel={() => setOpen(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!studentId || !catchUpAck) return;
                  runReschedule({
                    mode: "catch_up",
                    studentUserId: studentId,
                    targetDate,
                  });
                }}
              />
            ) : null}

            {tool === "shift_early" ? (
              <ShiftEarlyForm
                students={students}
                studentId={studentId}
                onStudentChange={handleStudentChange}
                targetDate={targetDate}
                onTargetDateChange={setTargetDate}
                studentCourses={studentCourses}
                selectedCourseIds={selectedCourseIds}
                onToggleCourse={toggleCourse}
                error={error}
                isPending={isPending}
                onCancel={() => setOpen(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!studentId || selectedCourseIds.length === 0) return;
                  runReschedule({
                    mode: "shift_early",
                    studentUserId: studentId,
                    courseIds: selectedCourseIds,
                    targetDate,
                  });
                }}
              />
            ) : null}

            {tool === "non_school_day" ? (
              <NonSchoolDayForm
                students={students}
                studentId={studentId}
                onStudentChange={handleStudentChange}
                fromDate={fromDate}
                onFromDateChange={setFromDate}
                toDate={toDate}
                onToDateChange={setToDate}
                studentCourses={studentCourses}
                selectedCourseIds={selectedCourseIds}
                onToggleCourse={toggleCourse}
                error={error}
                isPending={isPending}
                onCancel={() => setOpen(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (
                    !studentId ||
                    !fromDate ||
                    !toDate ||
                    selectedCourseIds.length === 0
                  ) {
                    return;
                  }
                  runReschedule({
                    mode: "non_school_day",
                    studentUserId: studentId,
                    courseIds: selectedCourseIds,
                    fromDate,
                    toDate,
                  });
                }}
              />
            ) : null}

            {tool === "shift_course" ? (
              <ShiftCourseForm
                students={students}
                studentId={studentId}
                onStudentChange={handleStudentChange}
                studentCourses={studentCourses}
                courseId={courseId}
                onCourseIdChange={setCourseId}
                startDate={startDate}
                onStartDateChange={setStartDate}
                destinationDate={destinationDate}
                onDestinationDateChange={setDestinationDate}
                error={error}
                isPending={isPending}
                onCancel={() => setOpen(false)}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!studentId || !courseId || !startDate || !destinationDate) {
                    return;
                  }
                  runReschedule({
                    mode: "shift_course",
                    studentUserId: studentId,
                    courseId,
                    startDate,
                    destinationDate,
                  });
                }}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
