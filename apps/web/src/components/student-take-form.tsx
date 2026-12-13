"use client";

import { useState, useTransition } from "react";
import type { StudentTakeDto } from "@/server/student-assignments";
import { verifyAssessmentPasswordAction } from "@/server/assessment-password-action";
import { submitStudentAssessmentAction } from "@/server/submit-student-assessment-action";
import {
  nextTakeStep,
  previousTakeStep,
  takePrimaryAction,
  takeQuestionLabel,
  type TakeStep,
} from "@/domain/take-steps";

export function StudentTakeForm({
  assessment,
}: {
  assessment: StudentTakeDto;
}) {
  const action = submitStudentAssessmentAction.bind(null, assessment.takingId);
  const total = assessment.questions.length;
  const [unlocked, setUnlocked] = useState(!assessment.requiresPassword);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isCheckingPassword, startPasswordTransition] = useTransition();

  const [step, setStep] = useState<TakeStep>({ kind: "question", index: 0 });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startedAt] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  );

  if (!unlocked) {
    return (
      <div className="mt-6 max-w-md rounded-lg border border-black/10 p-5 dark:border-white/15">
        <h2 className="text-base font-semibold">Assessment Password Required</h2>
        <p className="mt-1 text-sm text-black/60 dark:text-white/60">
          Enter the assessment password from your parent to begin this test.
        </p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            setPasswordError(null);
            startPasswordTransition(async () => {
              const res = await verifyAssessmentPasswordAction(passwordInput);
              if (res.ok) {
                setUnlocked(true);
              } else {
                setPasswordError(res.error);
              }
            });
          }}
        >
          <div>
            <label
              htmlFor="assessment-password-gate"
              className="block text-sm font-medium"
            >
              Assessment Password
            </label>
            <input
              id="assessment-password-gate"
              type="password"
              value={passwordInput}
              onChange={(event) => setPasswordInput(event.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
              required
            />
          </div>
          {passwordError ? (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
              {passwordError}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={isCheckingPassword}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {isCheckingPassword ? "Checking…" : "Start Assessment"}
          </button>
        </form>
      </div>
    );
  }

  const primary = takePrimaryAction(step, total);
  const showPrevious =
    step.kind === "review" || (step.kind === "question" && step.index > 0);
  const answeredCount = assessment.questions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0,
  ).length;

  return (
    <div className="mt-6 space-y-5">
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
      >
        <span>
          TEST MODE — Other areas are disabled until you submit this assessment.
        </span>
        <span className="flex items-center gap-3">
          <span>
            Answered {answeredCount} of {total}
          </span>
          {assessment.showTimer ? <span>Started {startedAt}</span> : null}
        </span>
      </div>

      <form action={action} className="space-y-6">
        {assessment.questions.map((question, index) => {
          const visible = step.kind === "question" && step.index === index;
          if (!visible) {
            return (
              <input
                key={question.id}
                type="hidden"
                name={`answer_${question.id}`}
                value={answers[question.id] ?? ""}
              />
            );
          }

          if (question.choices && question.choices.length > 0) {
            return (
              <fieldset key={question.id} className="space-y-3">
                <legend className="block text-sm font-medium">
                  {takeQuestionLabel(index, total)}: {question.prompt}
                </legend>
                <div className="space-y-2">
                  {question.choices.map((choice) => (
                    <label
                      key={choice}
                      className="flex cursor-pointer items-center gap-2 rounded-md border border-black/10 px-3 py-2 text-sm hover:bg-black/[0.02] dark:border-white/15 dark:hover:bg-white/[0.04]"
                    >
                      <input
                        type="radio"
                        name={`answer_${question.id}`}
                        value={choice}
                        checked={(answers[question.id] ?? "") === choice}
                        onChange={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [question.id]: choice,
                          }))
                        }
                      />
                      <span>{choice}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          }

          return (
            <div key={question.id} className="space-y-2">
              <label
                htmlFor={`answer_${question.id}`}
                className="block text-sm font-medium"
              >
                {takeQuestionLabel(index, total)}: {question.prompt}
              </label>
              <input
                id={`answer_${question.id}`}
                name={`answer_${question.id}`}
                type="text"
                value={answers[question.id] ?? ""}
                onChange={(event) =>
                  setAnswers((prev) => ({
                    ...prev,
                    [question.id]: event.target.value,
                  }))
                }
                className="w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
                required
              />
            </div>
          );
        })}

        {step.kind === "review" ? (
          <div>
            <h2 className="text-lg font-medium">Review</h2>
            <ul className="mt-3 divide-y divide-black/10 rounded-lg border border-black/10 text-sm dark:divide-white/10 dark:border-white/15">
              {assessment.questions.map((question, index) => {
                const value = (answers[question.id] ?? "").trim();
                const isIncomplete = value.length === 0;
                return (
                  <li
                    key={question.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <span className="font-medium">
                        {takeQuestionLabel(index, total)}:
                      </span>{" "}
                      {question.prompt} —{" "}
                      {isIncomplete ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
                          INCOMPLETE
                        </span>
                      ) : (
                        value
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep({ kind: "question", index })}
                      className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                    >
                      Go to Question {index + 1}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <div className="flex gap-3">
          {showPrevious ? (
            <button
              type="button"
              onClick={() =>
                setStep((current) => previousTakeStep(current, total))
              }
              className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
            >
              Previous Question
            </button>
          ) : null}
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              if (primary === "Submit Assessment") {
                event.currentTarget.form?.requestSubmit();
                return;
              }
              const field = event.currentTarget.form?.querySelector(
                "input[type='text']",
              ) as HTMLInputElement | null;
              if (field && !field.reportValidity()) return;
              setStep((current) => nextTakeStep(current, total));
            }}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            {primary}
          </button>
        </div>
      </form>
    </div>
  );
}
