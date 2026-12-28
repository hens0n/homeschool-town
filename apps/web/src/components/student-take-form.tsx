"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore, useTransition } from "react";
import type { StudentTakeDto } from "@/server/student-assignments";
import { verifyAssessmentPasswordAction } from "@/server/assessment-password-action";
import { submitStudentAssessmentAction } from "@/server/submit-student-assessment-action";
import {
  formatElapsedTimer,
  nextTakeStep,
  previousTakeStep,
  takePrimaryAction,
  takeQuestionLabel,
  type TakeStep,
} from "@/domain/take-steps";

const timerListeners = new Set<() => void>();
let timerInterval: ReturnType<typeof setInterval> | null = null;

function subscribeClock(listener: () => void): () => void {
  timerListeners.add(listener);
  if (timerInterval === null) {
    timerInterval = setInterval(() => {
      for (const l of timerListeners) {
        l();
      }
    }, 1000);
  }
  return () => {
    timerListeners.delete(listener);
    if (timerListeners.size === 0 && timerInterval !== null) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  };
}

function getClockSnapshot(): number {
  return Math.floor(Date.now() / 1000);
}

function getServerClockSnapshot(): number | null {
  return null;
}

const draftListeners = new Set<() => void>();

function notifyDraftListeners() {
  for (const listener of draftListeners) {
    listener();
  }
}

function subscribeDraft(listener: () => void): () => void {
  draftListeners.add(listener);
  return () => {
    draftListeners.delete(listener);
  };
}

function draftStorageKey(takingId: string): string {
  return `ht_assessment_draft_${takingId}`;
}

function readRawDraft(takingId: string): string | null {
  try {
    const key = draftStorageKey(takingId);
    return (
      window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key)
    );
  } catch {
    return null;
  }
}

function writeDraft(takingId: string, answers: Record<string, string>): void {
  try {
    const key = draftStorageKey(takingId);
    window.localStorage.setItem(key, JSON.stringify(answers));
    notifyDraftListeners();
  } catch {
    // Ignore storage quota/availability errors.
  }
}

function clearDraft(takingId: string): void {
  try {
    const key = draftStorageKey(takingId);
    window.localStorage.removeItem(key);
    window.sessionStorage.removeItem(key);
    notifyDraftListeners();
  } catch {
    // Ignore storage availability errors.
  }
}

function parseDraftAnswers(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const entries: Array<[string, string]> = [];
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") entries.push([k, v]);
    }
    return Object.fromEntries(entries);
  } catch {
    return {};
  }
}

function isNextRedirectError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return false;
  }
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

export function StudentTakeForm({
  assessment,
}: {
  assessment: StudentTakeDto;
}) {
  const router = useRouter();
  const total = assessment.questions.length;
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isCheckingPassword, startPasswordTransition] = useTransition();

  const [step, setStep] = useState<TakeStep>({ kind: "question", index: 0 });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draftDismissed, setDraftDismissed] = useState(false);
  const [isSubmitting, startSubmitTransition] = useTransition();
  const [startedAt] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  );
  const [startedAtEpochSec] = useState(() => Math.floor(Date.now() / 1000));
  const nowEpochSec = useSyncExternalStore(
    subscribeClock,
    getClockSnapshot,
    getServerClockSnapshot,
  );
  const elapsedSeconds =
    nowEpochSec === null ? 0 : Math.max(0, nowEpochSec - startedAtEpochSec);

  const rawDraft = useSyncExternalStore(
    subscribeDraft,
    () => readRawDraft(assessment.takingId),
    () => null,
  );
  const draftAnswers = useMemo(() => parseDraftAnswers(rawDraft), [rawDraft]);
  const draftCount = assessment.questions.filter(
    (q) => (draftAnswers[q.id] ?? "").trim().length > 0,
  ).length;
  const hasLocalAnswers = Object.values(answers).some(
    (v) => v.trim().length > 0,
  );

  function updateAnswer(questionId: string, value: string) {
    const next = { ...answers, [questionId]: value };
    setAnswers(next);
    writeDraft(assessment.takingId, next);
  }

  function handleFormSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setSubmitError(null);
    const formData = new FormData(event.currentTarget);

    startSubmitTransition(async () => {
      try {
        const result = await submitStudentAssessmentAction(
          assessment.takingId,
          formData,
        );
        if (result && !result.ok) {
          setSubmitError(result.error);
        }
      } catch (error) {
        if (isNextRedirectError(error)) {
          clearDraft(assessment.takingId);
          throw error;
        }
        setSubmitError("Could not submit assessment. Please try again.");
      }
    });
  }

  if (assessment.locked) {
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
              const res = await verifyAssessmentPasswordAction(
                assessment.takingId,
                passwordInput,
              );
              if (res.ok) {
                setPasswordInput("");
                router.refresh();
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

  if (total === 0) {
    return (
      <div className="mt-6 max-w-lg rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
        <h2 className="text-base font-semibold">
          This assessment isn&apos;t ready yet
        </h2>
        <p className="mt-1 text-amber-900/80 dark:text-amber-100/80">
          No questions have been added to this assessment yet. Ask your parent
          to finish setting it up before you start.
        </p>
        <div className="mt-4">
          <a
            href="/student/assignments"
            className="inline-flex rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background"
          >
            Back to Assignments
          </a>
        </div>
      </div>
    );
  }

  const primary = takePrimaryAction(step, total);
  const showPrevious =
    step.kind === "review" || (step.kind === "question" && step.index > 0);
  const answeredCount = assessment.questions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0,
  ).length;
  const showRestoreDraft =
    !draftDismissed && !hasLocalAnswers && draftCount > 0;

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
          {assessment.showTimer ? (
            <span className="inline-flex items-center gap-2 tabular-nums">
              <span aria-label="Elapsed time">
                Elapsed {formatElapsedTimer(elapsedSeconds)}
              </span>
              <span className="opacity-75">· Started {startedAt}</span>
            </span>
          ) : null}
        </span>
      </div>

      {showRestoreDraft ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-900 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-200">
          <span>
            Saved draft found ({draftCount} of {total} answered).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setAnswers(draftAnswers);
                setDraftDismissed(true);
              }}
              className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                clearDraft(assessment.takingId);
                setDraftDismissed(true);
              }}
              className="rounded-md border border-blue-300 px-3 py-1 text-xs font-medium hover:bg-blue-100 dark:border-blue-700 dark:hover:bg-blue-900/40"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}

      <form onSubmit={handleFormSubmit} className="space-y-6">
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
                        onChange={() => updateAnswer(question.id, choice)}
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
                  updateAnswer(question.id, event.target.value)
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
                      disabled={isSubmitting}
                      onClick={() => setStep({ kind: "question", index })}
                      className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
                    >
                      Go to Question {index + 1}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {submitError ? (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {submitError}
          </p>
        ) : null}

        <div className="flex gap-3">
          {showPrevious ? (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() =>
                setStep((current) => previousTakeStep(current, total))
              }
              className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
            >
              Previous Question
            </button>
          ) : null}
          <button
            type="button"
            disabled={isSubmitting}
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
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {primary === "Submit Assessment" && isSubmitting
              ? "Submitting…"
              : primary}
          </button>
        </div>
      </form>
    </div>
  );
}
