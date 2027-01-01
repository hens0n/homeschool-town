"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition } from "react";
import { formatDurationMinutes } from "@/domain/calendar";
import { getCourseColorMeta } from "@/domain/course-options";
import { computeDailyProgress, formatTimerClock } from "@/domain/today";
import type { StudentHelpRequestDto } from "@/server/help-requests";
import { toggleRoutineTaskAction } from "@/server/routine-actions";
import {
  logStudySessionAction,
  requestLessonHelpAction,
} from "@/server/today-actions";

const clockListeners = new Set<() => void>();
let clockInterval: ReturnType<typeof setInterval> | null = null;

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  if (clockInterval === null) {
    clockInterval = setInterval(() => {
      for (const l of clockListeners) l();
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockInterval !== null) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  };
}

function getNowSec(): number {
  return Math.floor(Date.now() / 1000);
}

function getServerNowSec(): number | null {
  return null;
}

type TodayLesson = {
  id: string;
  courseId: string;
  title: string;
  courseTitle: string;
  courseColor: string;
  href: string;
  estimatedMinutes: number;
  assignmentCount: number;
  completedAssignmentCount: number;
  hasQuiz: boolean;
  isDone: boolean;
};

type Props = {
  studentName: string;
  todayISO: string;
  streakDays: number;
  focusMinutesToday: number;
  readingMinutesToday: number;
  tasks: Array<{
    id: string;
    title: string;
    category: string;
    recurrence: string;
    completed: boolean;
  }>;
  lessons: TodayLesson[];
  helpRequests: StudentHelpRequestDto[];
};

const TIMER_PRESETS = [
  { label: "15m", minutes: 15 },
  { label: "25m", minutes: 25 },
  { label: "45m", minutes: 45 },
] as const;

export function StudentTodayChecklist({
  studentName,
  todayISO,
  streakDays,
  focusMinutesToday,
  readingMinutesToday,
  tasks,
  lessons,
  helpRequests,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Focus & Reading Timer state (no useEffect — driven by useSyncExternalStore clock)
  const [timerMode, setTimerMode] = useState<"focus" | "reading">("focus");
  const [targetMinutes, setTargetMinutes] = useState<number>(25);
  const [sessionLabel, setSessionLabel] = useState(
    lessons[0] ? `${lessons[0].courseTitle}: ${lessons[0].title}` : "Independent Study",
  );
  const [activeLessonId, setActiveLessonId] = useState<string | null>(
    lessons[0]?.id ?? null,
  );
  const [activeCourseId, setActiveCourseId] = useState<string | null>(
    lessons[0]?.courseId ?? null,
  );
  const [accumulatedSec, setAccumulatedSec] = useState(0);
  const [startedAtSec, setStartedAtSec] = useState<number | null>(null);
  const [timerStatus, setTimerStatus] = useState<string | null>(null);
  const [timerError, setTimerError] = useState<string | null>(null);

  // Help flag composer state
  const [helpLessonId, setHelpLessonId] = useState<string | null>(null);
  const [helpMessage, setHelpMessage] = useState("");
  const [helpStatus, setHelpStatus] = useState<string | null>(null);
  const [helpError, setHelpError] = useState<string | null>(null);

  const nowSec = useSyncExternalStore(
    subscribeClock,
    getNowSec,
    getServerNowSec,
  );

  const isRunning = startedAtSec !== null;
  const elapsedSec =
    accumulatedSec +
    (startedAtSec !== null && nowSec !== null
      ? Math.max(0, nowSec - startedAtSec)
      : 0);
  const targetSec = targetMinutes * 60;
  const remainingSec = Math.max(0, targetSec - elapsedSec);

  const doneTaskCount = tasks.filter((t) => t.completed).length;
  const doneLessonCount = lessons.filter((l) => l.isDone).length;
  const progress = computeDailyProgress({
    lessonsTotal: lessons.length,
    lessonsCompleted: doneLessonCount,
    tasksTotal: tasks.length,
    tasksCompleted: doneTaskCount,
  });
  const totalLoggedToday = focusMinutesToday + readingMinutesToday;
  const remainingLessonMins = lessons
    .filter((l) => !l.isDone)
    .reduce((sum, l) => sum + l.estimatedMinutes, 0);

  function handleStartPauseTimer() {
    setTimerStatus(null);
    setTimerError(null);
    if (startedAtSec !== null) {
      const current = getNowSec();
      setAccumulatedSec((prev) => prev + Math.max(0, current - startedAtSec));
      setStartedAtSec(null);
    } else {
      setStartedAtSec(getNowSec());
    }
  }

  function handleResetTimer() {
    setStartedAtSec(null);
    setAccumulatedSec(0);
    setTimerStatus(null);
    setTimerError(null);
  }

  function handleStartForLesson(lesson: TodayLesson) {
    setTimerMode("focus");
    setActiveLessonId(lesson.id);
    setActiveCourseId(lesson.courseId);
    setSessionLabel(`${lesson.courseTitle}: ${lesson.title}`);
    setAccumulatedSec(0);
    setStartedAtSec(getNowSec());
    setTimerStatus(`Focus timer running for ${lesson.title}.`);
    setTimerError(null);
  }

  function handleFinishAndLog() {
    setTimerStatus(null);
    setTimerError(null);
    const totalSec =
      accumulatedSec +
      (startedAtSec !== null ? Math.max(0, getNowSec() - startedAtSec) : 0);
    // If the student hits Finish & Log after starting or testing, log at least 1 min (or targetMinutes if they haven't started)
    const loggedMinutes =
      totalSec >= 30 ? Math.max(1, Math.round(totalSec / 60)) : targetMinutes;

    setStartedAtSec(null);
    setAccumulatedSec(0);

    startTransition(async () => {
      const res = await logStudySessionAction({
        courseId: activeCourseId,
        lessonId: activeLessonId,
        label: sessionLabel.trim() || (timerMode === "reading" ? "Daily Reading" : "Focus Session"),
        mode: timerMode,
        durationMinutes: loggedMinutes,
        sessionDate: todayISO,
      });
      if (!res.ok) {
        setTimerError(res.error);
        return;
      }
      setTimerStatus(
        timerMode === "reading"
          ? `Logged ${res.durationMinutes}m to your Reading Log & today's hours!`
          : `Logged ${res.durationMinutes}m focus session to today's study hours!`,
      );
      router.refresh();
    });
  }

  function handleSendHelp(lesson: TodayLesson) {
    setHelpError(null);
    setHelpStatus(null);
    const trimmed = helpMessage.trim();
    if (trimmed.length < 2) {
      setHelpError("Write a quick note about what you need help with.");
      return;
    }

    startTransition(async () => {
      const res = await requestLessonHelpAction({
        courseId: lesson.courseId,
        lessonId: lesson.id,
        message: trimmed,
      });
      if (!res.ok) {
        setHelpError(res.error);
        return;
      }
      setHelpMessage("");
      setHelpLessonId(null);
      setHelpStatus(`Sent help request to your parent for ${lesson.title}.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <section className="ui-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {studentName}&apos;s Plan for Today
            </h1>
            <p className="mt-0.5 text-sm text-muted">
              {todayISO} · {lessons.length}{" "}
              {lessons.length === 1 ? "lesson" : "lessons"} · {tasks.length}{" "}
              routine {tasks.length === 1 ? "task" : "tasks"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
              <span aria-hidden="true">🔥</span>
              {streakDays}-Day Study Streak
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-xs font-semibold tabular-nums text-success">
              ✓ {formatDurationMinutes(totalLoggedToday)} logged today
            </span>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-muted">
              {progress.allDone
                ? "All lessons and routine items completed for today!"
                : "Daily completion (lessons + routine)"}
            </span>
            <span className="font-semibold tabular-nums text-foreground">
              {progress.completedCount} of {progress.totalCount} done ·{" "}
              {progress.percent}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-border">
            <div
              className={`h-full rounded-full transition-all ${
                progress.allDone ? "bg-success" : "bg-accent"
              }`}
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Today&apos;s Lessons
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {doneLessonCount} / {lessons.length}
          </div>
          <div className="mt-1 text-xs text-muted">
            {remainingLessonMins > 0
              ? `Est. ${formatDurationMinutes(remainingLessonMins)} left`
              : "All scheduled lessons done"}
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Routine Checkoffs
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {doneTaskCount} / {tasks.length}
          </div>
          <div className="mt-1 text-xs text-muted">
            Daily habits &amp; chores
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Study &amp; Reading Today
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {totalLoggedToday}m
          </div>
          <div className="mt-1 text-xs text-muted">
            {focusMinutesToday}m focus · {readingMinutesToday}m reading
          </div>
        </div>
      </div>

      {helpStatus ? (
        <p
          role="status"
          className="rounded-lg border border-success/30 bg-success-soft px-4 py-2.5 text-xs font-medium text-success"
        >
          {helpStatus}
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section className="ui-card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Scheduled Lessons
            </h2>
            <div className="flex items-center gap-3 text-xs">
              <Link
                href={`/calendar/weekly?date=${todayISO}`}
                className="font-medium text-muted hover:text-foreground hover:underline"
              >
                Print Weekly Sheet
              </Link>
              <Link
                href="/student/calendar"
                className="font-medium text-accent hover:underline"
              >
                Full Calendar
              </Link>
            </div>
          </div>

          {lessons.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted">
              No lessons scheduled for {todayISO}.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {lessons.map((lesson) => {
                const colorMeta = getCourseColorMeta(lesson.courseColor);
                const isAskingHelp = helpLessonId === lesson.id;

                return (
                  <li
                    key={lesson.id}
                    className={`rounded-xl border border-border bg-surface-muted/35 p-4 text-sm transition-colors ${
                      lesson.isDone ? "opacity-75" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${colorMeta.swatchClass}`}
                          />
                          <Link
                            href={lesson.href}
                            className={`font-semibold text-foreground hover:text-accent hover:underline ${
                              lesson.isDone ? "line-through text-muted" : ""
                            }`}
                          >
                            {lesson.courseTitle} · {lesson.title}
                          </Link>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          Est. {formatDurationMinutes(lesson.estimatedMinutes)}
                          {lesson.assignmentCount > 0
                            ? ` · ${lesson.completedAssignmentCount}/${lesson.assignmentCount} ${
                                lesson.assignmentCount === 1
                                  ? "assignment"
                                  : "assignments"
                              }`
                            : ""}
                          {lesson.hasQuiz ? " · Includes online quiz" : ""}
                        </p>
                      </div>
                      <span
                        className={
                          lesson.isDone
                            ? "rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold text-success"
                            : "rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent"
                        }
                      >
                        {lesson.isDone ? "Done" : "Scheduled"}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <Link
                        href={lesson.href}
                        className="ui-btn-primary h-7 px-3 text-xs"
                      >
                        Open Lesson →
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleStartForLesson(lesson)}
                        className="ui-btn-secondary h-7 px-2.5 text-xs"
                      >
                        ⏱ Start Focus Timer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHelpLessonId(isAskingHelp ? null : lesson.id);
                          setHelpError(null);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-warning/35 bg-warning-soft/70 px-2.5 text-xs font-medium text-warning transition-colors hover:bg-warning-soft"
                      >
                        Ask Parent for Help
                      </button>
                    </div>

                    {isAskingHelp ? (
                      <div className="mt-3 space-y-2 rounded-lg border border-warning/30 bg-surface p-3">
                        <label className="block text-xs font-medium text-foreground">
                          What are you stuck on in {lesson.title}?
                          <textarea
                            rows={2}
                            value={helpMessage}
                            onChange={(e) => setHelpMessage(e.target.value)}
                            placeholder="e.g., I'm confused about problem #4 on the practice sheet..."
                            className="ui-input mt-1.5"
                          />
                        </label>
                        {helpError ? (
                          <p role="alert" className="text-xs text-danger">
                            {helpError}
                          </p>
                        ) : null}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setHelpLessonId(null);
                              setHelpMessage("");
                            }}
                            className="ui-btn-secondary h-7 px-2.5 text-xs"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSendHelp(lesson)}
                            className="ui-btn-primary h-7 px-3 text-xs"
                          >
                            {isPending ? "Sending…" : "Send Help Flag"}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section
            aria-label="Focus and Reading Timer"
            className="ui-card p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Focus &amp; Reading Timer
              </h2>
              <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                Auto-Logs
              </span>
            </div>

            <div className="mt-3 inline-flex w-full rounded-lg border border-border bg-surface-muted/70 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTimerMode("focus")}
                className={
                  timerMode === "focus"
                    ? "flex-1 rounded-md bg-surface py-1.5 font-semibold text-foreground shadow-xs"
                    : "flex-1 rounded-md py-1.5 font-medium text-muted hover:text-foreground"
                }
              >
                Focus Study
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerMode("reading");
                  setActiveLessonId(null);
                  setActiveCourseId(null);
                  if (
                    lessons.some(
                      (l) => sessionLabel === `${l.courseTitle}: ${l.title}`,
                    )
                  ) {
                    setSessionLabel("Independent Reading");
                  }
                }}
                className={
                  timerMode === "reading"
                    ? "flex-1 rounded-md bg-surface py-1.5 font-semibold text-foreground shadow-xs"
                    : "flex-1 rounded-md py-1.5 font-medium text-muted hover:text-foreground"
                }
              >
                Reading Log
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-accent/25 bg-accent-soft/35 p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                {timerMode === "reading" ? "Reading Session" : "Focus Session"}
              </div>
              <div
                aria-label="Focus timer display"
                className="mt-1 font-mono text-3xl font-bold tracking-tight tabular-nums text-foreground"
              >
                {formatTimerClock(remainingSec)}
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {isRunning
                  ? `Running · ${formatTimerClock(elapsedSec)} elapsed`
                  : elapsedSec > 0
                    ? `Paused · ${formatTimerClock(elapsedSec)} elapsed`
                    : `Target ${targetMinutes}m · Logs automatically on finish`}
              </p>

              <div className="mt-3 flex justify-center gap-1.5">
                {TIMER_PRESETS.map((preset) => (
                  <button
                    key={preset.minutes}
                    type="button"
                    disabled={isRunning}
                    onClick={() => {
                      setTargetMinutes(preset.minutes);
                      setAccumulatedSec(0);
                    }}
                    className={
                      targetMinutes === preset.minutes
                        ? "rounded-md bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-foreground"
                        : "rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-medium text-muted hover:text-foreground disabled:opacity-50"
                    }
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleStartPauseTimer}
                  className="ui-btn-primary h-8 px-3.5 text-xs"
                >
                  {isRunning ? "Pause" : elapsedSec > 0 ? "Resume" : "Start"}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleFinishAndLog}
                  className="ui-btn-secondary h-8 px-3 text-xs"
                >
                  {isPending ? "Logging…" : "Finish & Log"}
                </button>
                {elapsedSec > 0 ? (
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    className="ui-btn-secondary h-8 px-2.5 text-xs"
                  >
                    Reset
                  </button>
                ) : null}
              </div>
            </div>

            <label className="mt-3 block text-xs font-medium text-muted">
              <span>
                {timerMode === "reading" ? "Book or Reading Title" : "Studying"}
              </span>
              <input
                type="text"
                value={sessionLabel}
                onChange={(e) => setSessionLabel(e.target.value)}
                placeholder={
                  timerMode === "reading"
                    ? "e.g., The Hobbit — Chapter 3"
                    : "e.g., Biology Lesson 2"
                }
                className="ui-input mt-1 text-xs"
              />
            </label>

            {timerStatus ? (
              <p role="status" className="mt-2.5 text-xs font-medium text-success">
                {timerStatus}
              </p>
            ) : null}
            {timerError ? (
              <p role="alert" className="mt-2.5 text-xs font-medium text-danger">
                {timerError}
              </p>
            ) : null}
          </section>

          <section className="ui-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Chores &amp; Daily Routine
              </h2>
              <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted">
                {doneTaskCount} / {tasks.length}
              </span>
            </div>
            {tasks.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                No routine tasks assigned for today.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {tasks.map((task) => (
                  <li key={task.id} className="py-2.5 text-sm">
                    <label className="flex cursor-pointer items-center gap-3">
                      <input
                        type="checkbox"
                        checked={task.completed}
                        disabled={isPending}
                        onChange={(e) => {
                          startTransition(async () => {
                            await toggleRoutineTaskAction({
                              taskId: task.id,
                              completed: e.target.checked,
                              date: todayISO,
                            });
                            router.refresh();
                          });
                        }}
                      />
                      <span
                        className={
                          task.completed
                            ? "line-through text-muted"
                            : "font-medium text-foreground"
                        }
                      >
                        {task.title}
                      </span>
                      <span className="ml-auto rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                        {task.category}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {helpRequests.length > 0 ? (
        <section className="ui-card p-5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            Your Help Flags &amp; Parent Replies
          </h2>
          <ul className="mt-3 divide-y divide-border text-sm">
            {helpRequests.map((req) => (
              <li key={req.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {req.courseTitle
                      ? `${req.courseTitle}${req.lessonTitle ? `: ${req.lessonTitle}` : ""}`
                      : req.lessonTitle ?? "General Question"}
                  </span>
                  <span
                    className={
                      req.status === "resolved"
                        ? "rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-semibold text-success"
                        : "rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-semibold text-warning"
                    }
                  >
                    {req.status === "resolved" ? "Answered" : "Waiting on Parent"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted">“{req.message}”</p>
                {req.parentReply ? (
                  <p className="mt-1.5 rounded-md bg-accent-soft/50 px-3 py-1.5 text-xs font-medium text-foreground">
                    Parent reply: {req.parentReply}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-3 text-sm">
        <Link
          href="/logs"
          className="ui-btn-secondary px-3.5 py-2 text-xs font-medium"
        >
          Log Reading / Activities →
        </Link>
        <Link
          href="/student/assignments"
          className="ui-btn-secondary px-3.5 py-2 text-xs font-medium"
        >
          View Assessments →
        </Link>
      </div>
    </div>
  );
}
