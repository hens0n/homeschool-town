"use client";

import { useState, useTransition } from "react";
import type { UserSettingsDto } from "@/domain/settings";
import { updateStudentCustomizationsAction } from "@/server/profile-actions";

export function StudentCustomizationsSection({
  studentId,
  initialSettings,
}: {
  studentId: string;
  initialSettings: UserSettingsDto;
}) {
  const [lateLessonsAlert, setLateLessonsAlert] = useState(
    initialSettings.lateLessonsAlert,
  );
  const [upcomingAssessmentsAlert, setUpcomingAssessmentsAlert] = useState(
    initialSettings.upcomingAssessmentsAlert,
  );
  const [allowImmediateReview, setAllowImmediateReview] = useState(
    initialSettings.allowImmediateReview,
  );
  const [enableAllReviewByParent, setEnableAllReviewByParent] = useState(
    initialSettings.enableAllReviewByParent,
  );
  const [allowSeeGrades, setAllowSeeGrades] = useState(
    initialSettings.allowSeeGrades,
  );
  const [workAhead, setWorkAhead] = useState(initialSettings.workAhead);
  const [showTimer, setShowTimer] = useState(initialSettings.showTimer);
  const [assessmentPassword, setAssessmentPassword] = useState(
    initialSettings.assessmentPassword,
  );
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const result = await updateStudentCustomizationsAction({
        studentId,
        lateLessonsAlert,
        upcomingAssessmentsAlert,
        allowImmediateReview,
        enableAllReviewByParent,
        allowSeeGrades,
        workAhead,
        showTimer,
        assessmentPassword,
      });
      setStatus(result.ok ? "Student customizations saved." : result.error);
    });
  }

  return (
    <section aria-labelledby="student-customizations-heading" className="mt-8">
      <h2
        id="student-customizations-heading"
        className="text-lg font-semibold tracking-tight"
      >
        Student Customizations
      </h2>
      <form
        onSubmit={handleSave}
        className="mt-3 max-w-lg space-y-3 rounded-lg border border-black/10 p-4 text-sm dark:border-white/15"
      >
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={lateLessonsAlert}
            onChange={(e) => setLateLessonsAlert(e.target.checked)}
          />
          <span>Late Lessons Alert</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={upcomingAssessmentsAlert}
            onChange={(e) => setUpcomingAssessmentsAlert(e.target.checked)}
          />
          <span>Upcoming Assessments Alert</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={allowImmediateReview}
            onChange={(e) => setAllowImmediateReview(e.target.checked)}
          />
          <span>Allow Immediate Review</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={enableAllReviewByParent}
            onChange={(e) => setEnableAllReviewByParent(e.target.checked)}
          />
          <span>Enable All Review by Parent</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={allowSeeGrades}
            onChange={(e) => setAllowSeeGrades(e.target.checked)}
          />
          <span>Allow See Grades</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={workAhead}
            onChange={(e) => setWorkAhead(e.target.checked)}
          />
          <span>Work Ahead</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={showTimer}
            onChange={(e) => setShowTimer(e.target.checked)}
          />
          <span>Show Timer</span>
        </label>

        <div className="border-t border-black/10 pt-3 dark:border-white/10">
          <label
            htmlFor="student-assessment-password"
            className="block text-xs font-medium text-black/60 dark:text-white/60"
          >
            Student Assessment Password (used when per-student mode is active)
          </label>
          <input
            id="student-assessment-password"
            type="text"
            value={assessmentPassword}
            onChange={(e) => setAssessmentPassword(e.target.value)}
            placeholder="Optional student password"
            className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
          />
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Save Student Settings"}
          </button>
          {status ? (
            <span
              role="status"
              className="text-xs text-black/70 dark:text-white/70"
            >
              {status}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
