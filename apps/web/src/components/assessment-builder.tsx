"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type {
  AssessmentBuilderDto,
  BuilderQuestionDto,
} from "@/server/assessment-builder";
import {
  deleteAssessmentQuestionAction,
  moveAssessmentQuestionAction,
  saveAssessmentQuestionAction,
} from "@/server/assessment-builder-actions";

type QuestionType = "short_answer" | "multiple_choice";

export function AssessmentBuilder({
  assessment,
}: {
  assessment: AssessmentBuilderDto;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState("");
  const [questionType, setQuestionType] =
    useState<QuestionType>("short_answer");
  const [choices, setChoices] = useState<string[]>(["", ""]);
  const [correctAnswer, setCorrectAnswer] = useState("");
  const [points, setPoints] = useState("1");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalPoints = assessment.questions.reduce(
    (sum, q) => sum + q.pointsPossible,
    0,
  );

  function resetForm() {
    setEditingId(null);
    setPrompt("");
    setQuestionType("short_answer");
    setChoices(["", ""]);
    setCorrectAnswer("");
    setPoints("1");
    setError(null);
  }

  function startEdit(q: BuilderQuestionDto) {
    setStatusMessage(null);
    setError(null);
    setEditingId(q.id);
    setPrompt(q.prompt);
    if (q.choices && q.choices.length > 0) {
      setQuestionType("multiple_choice");
      setChoices(q.choices);
    } else {
      setQuestionType("short_answer");
      setChoices(["", ""]);
    }
    setCorrectAnswer(q.correctAnswer);
    setPoints(String(q.pointsPossible));
  }

  function handleChoiceChange(idx: number, value: string) {
    const previous = choices[idx] ?? "";
    const next = choices.map((c, i) => (i === idx ? value : c));
    setChoices(next);
    if (correctAnswer === previous && previous.trim() !== "") {
      setCorrectAnswer(value);
    }
  }

  function handleRemoveChoice(idx: number) {
    const removed = choices[idx];
    const next = choices.filter((_, i) => i !== idx);
    setChoices(next);
    if (correctAnswer === removed) {
      setCorrectAnswer("");
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const parsedPoints = Number.parseFloat(points);
    if (!Number.isFinite(parsedPoints) || parsedPoints <= 0) {
      setError("Points must be a positive number.");
      return;
    }

    const cleanedChoices =
      questionType === "multiple_choice"
        ? choices.map((c) => c.trim()).filter((c) => c.length > 0)
        : undefined;

    startTransition(async () => {
      const res = await saveAssessmentQuestionAction({
        courseId: assessment.courseId,
        lessonId: assessment.lessonId,
        assignmentId: assessment.assignmentId,
        questionId: editingId ?? undefined,
        prompt: prompt.trim(),
        questionType,
        choices: cleanedChoices,
        correctAnswer: correctAnswer.trim(),
        pointsPossible: parsedPoints,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setStatusMessage(editingId ? "Question updated." : "Question added.");
      resetForm();
      router.refresh();
    });
  }

  function handleDelete(q: BuilderQuestionDto) {
    const confirmed = window.confirm(
      "Delete this question from the assessment?",
    );
    if (!confirmed) return;

    setError(null);
    setStatusMessage(null);
    startTransition(async () => {
      const res = await deleteAssessmentQuestionAction({
        courseId: assessment.courseId,
        lessonId: assessment.lessonId,
        assignmentId: assessment.assignmentId,
        questionId: q.id,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (editingId === q.id) resetForm();
      setStatusMessage("Question deleted.");
      router.refresh();
    });
  }

  function handleMove(questionId: string, direction: "up" | "down") {
    setError(null);
    setStatusMessage(null);
    startTransition(async () => {
      const res = await moveAssessmentQuestionAction({
        courseId: assessment.courseId,
        lessonId: assessment.lessonId,
        assignmentId: assessment.assignmentId,
        questionId,
        direction,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  const isReady = assessment.questions.length > 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-black/10 bg-black/[0.02] p-4 text-sm dark:border-white/10 dark:bg-white/[0.04]">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={
              isReady
                ? "rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                : "rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
            }
          >
            {isReady ? "Ready for Students" : "Draft — No Questions"}
          </span>
          <span className="text-black/70 dark:text-white/70">
            {assessment.questions.length}{" "}
            {assessment.questions.length === 1 ? "question" : "questions"} ·{" "}
            {totalPoints} {totalPoints === 1 ? "point" : "points"}
          </span>
        </div>
        {!isReady ? (
          <p className="text-xs text-black/60 dark:text-white/60">
            Add at least one question before this assessment appears to
            students.
          </p>
        ) : null}
      </div>

      {statusMessage ? (
        <p
          role="status"
          className="text-sm text-green-700 dark:text-green-400"
        >
          {statusMessage}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <section aria-label="Assessment questions">
        <h2 className="text-lg font-semibold tracking-tight">Questions</h2>
        {assessment.questions.length === 0 ? (
          <div className="mt-3 rounded-lg border border-dashed border-black/15 p-6 text-center text-sm text-black/60 dark:border-white/20 dark:text-white/60">
            No questions yet. Use the form below to add your first question.
          </div>
        ) : (
          <ol className="mt-4 space-y-3">
            {assessment.questions.map((q, index) => (
              <li
                key={q.id}
                className="rounded-lg border border-black/10 p-4 text-sm dark:border-white/15"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">
                        Question {index + 1}
                      </span>
                      <span className="rounded bg-black/5 px-2 py-0.5 text-xs text-black/70 dark:bg-white/10 dark:text-white/70">
                        {q.choices ? "Multiple Choice" : "Short Answer"}
                      </span>
                      <span className="text-xs text-black/60 dark:text-white/60">
                        {q.pointsPossible}{" "}
                        {q.pointsPossible === 1 ? "pt" : "pts"}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{q.prompt}</p>
                    {q.choices ? (
                      <ul className="space-y-1 pl-4 text-xs text-black/75 dark:text-white/75">
                        {q.choices.map((choice) => {
                          const isCorrect = choice === q.correctAnswer;
                          return (
                            <li
                              key={choice}
                              className={
                                isCorrect
                                  ? "list-disc font-semibold text-emerald-700 dark:text-emerald-400"
                                  : "list-disc"
                              }
                            >
                              {choice}
                              {isCorrect ? " (Correct Answer)" : ""}
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-xs text-black/60 dark:text-white/60">
                        Correct answer:{" "}
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">
                          {q.correctAnswer}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isPending || index === 0}
                      onClick={() => handleMove(q.id, "up")}
                      aria-label={`Move question ${index + 1} up`}
                      className="rounded border border-black/15 px-2 py-1 text-xs hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/10"
                    >
                      Up
                    </button>
                    <button
                      type="button"
                      disabled={
                        isPending || index === assessment.questions.length - 1
                      }
                      onClick={() => handleMove(q.id, "down")}
                      aria-label={`Move question ${index + 1} down`}
                      className="rounded border border-black/15 px-2 py-1 text-xs hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:hover:bg-white/10"
                    >
                      Down
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => startEdit(q)}
                      className="rounded border border-black/15 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-black/5 disabled:opacity-40 dark:border-white/20 dark:text-blue-400 dark:hover:bg-white/10"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isPending || q.responseCount > 0}
                      title={
                        q.responseCount > 0
                          ? "Cannot delete a question with student responses"
                          : "Delete question"
                      }
                      onClick={() => handleDelete(q)}
                      className="rounded border border-red-500/30 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 disabled:opacity-40 dark:text-red-400"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section
        aria-label={editingId ? "Edit question" : "Add question"}
        className="rounded-lg border border-black/10 p-5 dark:border-white/15"
      >
        <h2 className="text-lg font-semibold tracking-tight">
          {editingId ? "Edit Question" : "Add Question"}
        </h2>
        <form onSubmit={handleSave} noValidate className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="builder-question-type"
                className="block text-sm font-medium"
              >
                Question Type
              </label>
              <select
                id="builder-question-type"
                value={questionType}
                onChange={(e) => {
                  const nextType = e.target.value as QuestionType;
                  setQuestionType(nextType);
                  setCorrectAnswer("");
                }}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              >
                <option value="short_answer">Short Answer</option>
                <option value="multiple_choice">Multiple Choice</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="builder-question-points"
                className="block text-sm font-medium"
              >
                Points Possible
              </label>
              <input
                id="builder-question-points"
                type="number"
                min={0.5}
                step={0.5}
                value={points}
                onChange={(e) => setPoints(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="builder-question-prompt"
              className="block text-sm font-medium"
            >
              Prompt
            </label>
            <textarea
              id="builder-question-prompt"
              rows={3}
              value={prompt}
              placeholder="e.g., Which organelle is known as the powerhouse of the cell?"
              onChange={(e) => setPrompt(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-2 text-sm dark:border-white/20"
            />
          </div>

          {questionType === "multiple_choice" ? (
            <div className="space-y-2">
              <span className="block text-sm font-medium">
                Choices (select the correct answer)
              </span>
              {choices.map((choice, idx) => {
                const trimmed = choice.trim();
                const isSelected =
                  trimmed.length > 0 && correctAnswer === trimmed;
                return (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="mc-correct-answer"
                      aria-label={`Mark choice ${idx + 1} as correct`}
                      checked={isSelected}
                      disabled={trimmed.length === 0}
                      onChange={() => setCorrectAnswer(trimmed)}
                    />
                    <input
                      type="text"
                      aria-label={`Choice ${idx + 1}`}
                      value={choice}
                      placeholder={`Choice ${idx + 1}`}
                      onChange={(e) => handleChoiceChange(idx, e.target.value)}
                      className="flex-1 rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                    />
                    {choices.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveChoice(idx)}
                        className="rounded border border-black/15 px-2.5 py-1 text-xs hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                );
              })}
              {choices.length < 10 ? (
                <button
                  type="button"
                  onClick={() => setChoices((prev) => [...prev, ""])}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  + Add Choice
                </button>
              ) : null}
            </div>
          ) : (
            <div>
              <label
                htmlFor="builder-correct-answer"
                className="block text-sm font-medium"
              >
                Correct Answer
              </label>
              <input
                id="builder-correct-answer"
                type="text"
                value={correctAnswer}
                placeholder="e.g., Mitochondria"
                onChange={(e) => setCorrectAnswer(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              />
              <p className="mt-1 text-xs text-black/55 dark:text-white/55">
                Auto-grading ignores leading/trailing spaces and letter case.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
              >
                Cancel Edit
              </button>
            ) : null}
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background disabled:opacity-50"
            >
              {isPending
                ? "Saving…"
                : editingId
                  ? "Update Question"
                  : "Add Question"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
