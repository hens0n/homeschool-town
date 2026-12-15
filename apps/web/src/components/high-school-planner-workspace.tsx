"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  ALABAMA_TRACK_PRESETS,
  PLAN_GRADE_LEVELS,
  SUBJECT_AREAS,
  getSubjectAreaMeta,
  gradeLevelLabel,
  nextCourseStatus,
  summarizePlanCredits,
  type HighSchoolPlanRecord,
  type PlanGradeLevel,
  type PlanMilestone,
  type PlannedCourse,
  type PlannedCourseStatus,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
} from "@/domain/high-school-planner";
import type { PlannerStudentOption } from "@/server/high-school-planner";
import {
  addPlannedCourseAction,
  applyTrackPresetAction,
  createPoolCourseAction,
  deletePlannedCourseAction,
  deletePoolCourseAction,
  saveHighSchoolMilestonesAction,
  saveHighSchoolPlanSettingsAction,
  updatePlannedCourseAction,
} from "@/server/high-school-planner-actions";

type TabKey = "plan" | "pool" | "milestones";

type Props = {
  students: PlannerStudentOption[];
  selectedStudentId: string | null;
  initialPool: PoolCourse[];
  initialPlan: HighSchoolPlanRecord | null;
};

function statusLabel(status: PlannedCourseStatus): string {
  if (status === "completed") return "Completed";
  if (status === "in_progress") return "In Progress";
  return "Planned";
}

function statusPillClasses(status: PlannedCourseStatus): string {
  if (status === "completed") {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
  }
  if (status === "in_progress") {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
  }
  return "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300";
}

export function HighSchoolPlannerWorkspace({
  students,
  selectedStudentId,
  initialPool,
  initialPlan,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("plan");
  const [pool, setPool] = useState<PoolCourse[]>(initialPool);
  const [plan, setPlan] = useState<HighSchoolPlanRecord | null>(initialPlan);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Editable plan settings state (credit targets per subject + track name + grad year)
  const [trackName, setTrackName] = useState(
    initialPlan?.trackName ?? ALABAMA_TRACK_PRESETS.alabama_option_a.name,
  );
  const [graduationYearInput, setGraduationYearInput] = useState(
    initialPlan?.graduationYear ? String(initialPlan.graduationYear) : "",
  );
  const [targetsDraft, setTargetsDraft] = useState<SubjectTargets>(
    initialPlan?.subjectTargets ?? ALABAMA_TRACK_PRESETS.alabama_option_a.targets,
  );
  const [showTargetEditor, setShowTargetEditor] = useState(false);

  // Add-course-to-plan state
  const [addingForGrade, setAddingForGrade] = useState<PlanGradeLevel | null>(null);
  const [selectedPoolId, setSelectedPoolId] = useState<string>("");
  const [customCourseTitle, setCustomCourseTitle] = useState("");
  const [customCourseSubject, setCustomCourseSubject] =
    useState<SubjectAreaKey>("english");
  const [customCourseCredits, setCustomCourseCredits] = useState("1");
  const [customCourseNotes, setCustomCourseNotes] = useState("");
  const [showEighthGrade, setShowEighthGrade] = useState(
    () => (initialPlan?.plannedCourses.some((c) => c.gradeLevel === 8) ?? false),
  );

  // Course pool form state
  const [poolFilterSubject, setPoolFilterSubject] = useState<string>("all");
  const [poolTitle, setPoolTitle] = useState("");
  const [poolSubject, setPoolSubject] = useState<SubjectAreaKey>("electives");
  const [poolCredits, setPoolCredits] = useState("1");
  const [poolRecGrade, setPoolRecGrade] = useState<string>("9");
  const [poolNotes, setPoolNotes] = useState("");
  const [poolAddGrade, setPoolAddGrade] = useState<PlanGradeLevel>(9);

  // Milestones draft state
  const [milestonesDraft, setMilestonesDraft] = useState<PlanMilestone[]>(
    initialPlan?.milestones ?? [],
  );
  const [newMilestoneLabel, setNewMilestoneLabel] = useState("");
  const [newMilestoneCategory, setNewMilestoneCategory] = useState("Custom");

  function notify(msg: string) {
    setErrorMessage(null);
    setFeedback(msg);
  }

  function notifyError(err: unknown) {
    setFeedback(null);
    setErrorMessage(
      err instanceof Error ? err.message : "Something went wrong. Please try again.",
    );
  }

  if (students.length === 0 || !selectedStudentId || !plan) {
    return (
      <div className="rounded-lg border border-black/10 p-6 text-sm text-black/70 dark:border-white/10 dark:text-white/70">
        Add at least one student on your{" "}
        <Link href="/profile" className="font-medium text-blue-600 hover:underline">
          Profile
        </Link>{" "}
        page to create a high school graduation plan.
      </div>
    );
  }

  const selectedStudent = students.find((s) => s.id === selectedStudentId);
  const summary = summarizePlanCredits(plan.plannedCourses, targetsDraft);
  const completedMilestonesCount = milestonesDraft.filter((m) => m.completed).length;

  function syncPlanState(updated: HighSchoolPlanRecord) {
    setPlan(updated);
    setTrackName(updated.trackName);
    setGraduationYearInput(
      updated.graduationYear ? String(updated.graduationYear) : "",
    );
    setTargetsDraft(updated.subjectTargets);
    setMilestonesDraft(updated.milestones);
  }

  function handleSaveSettings() {
    if (!selectedStudentId) return;
    const trimmedGrad = graduationYearInput.trim();
    const parsedGrad = trimmedGrad ? Number(trimmedGrad) : null;
    if (
      parsedGrad !== null &&
      (!Number.isInteger(parsedGrad) || parsedGrad < 2020 || parsedGrad > 2050)
    ) {
      setErrorMessage("Graduation year must be between 2020 and 2050.");
      return;
    }

    startTransition(async () => {
      try {
        const updated = await saveHighSchoolPlanSettingsAction({
          studentUserId: selectedStudentId,
          trackName: trackName.trim() || "Custom Plan",
          graduationYear: parsedGrad,
          subjectTargets: targetsDraft,
        });
        syncPlanState(updated);
        notify(`Saved graduation requirements for ${selectedStudent?.name ?? "student"}.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleApplyPreset(presetKey: TrackPresetKey) {
    if (!selectedStudentId) return;
    startTransition(async () => {
      try {
        const updated = await applyTrackPresetAction({
          studentUserId: selectedStudentId,
          presetKey,
        });
        syncPlanState(updated);
        notify(`Applied ${ALABAMA_TRACK_PRESETS[presetKey].name} credit targets.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleAddCourseToPlan(gradeLevel: PlanGradeLevel) {
    if (!selectedStudentId) return;
    const poolCourse = selectedPoolId
      ? pool.find((p) => p.id === selectedPoolId)
      : null;

    const title = poolCourse ? poolCourse.title : customCourseTitle.trim();
    const subjectArea = poolCourse ? poolCourse.subjectArea : customCourseSubject;
    const credits = poolCourse
      ? poolCourse.defaultCredits
      : Number(customCourseCredits);
    const notes = poolCourse
      ? poolCourse.notes
      : customCourseNotes.trim() || null;

    if (!title) {
      setErrorMessage("Choose a course from your pool or enter a course title.");
      return;
    }
    if (!Number.isFinite(credits) || credits < 0.25 || credits > 10) {
      setErrorMessage("Credits must be between 0.25 and 10.");
      return;
    }

    startTransition(async () => {
      try {
        const updated = await addPlannedCourseAction({
          studentUserId: selectedStudentId,
          poolCourseId: poolCourse?.id ?? null,
          title,
          subjectArea,
          gradeLevel,
          credits,
          status: "planned",
          notes,
        });
        syncPlanState(updated);
        setAddingForGrade(null);
        setSelectedPoolId("");
        setCustomCourseTitle("");
        setCustomCourseNotes("");
        setCustomCourseCredits("1");
        notify(`Added "${title}" to ${gradeLevelLabel(gradeLevel)}.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleQuickAddFromPool(poolCourse: PoolCourse, gradeLevel: PlanGradeLevel) {
    if (!selectedStudentId) return;
    startTransition(async () => {
      try {
        const updated = await addPlannedCourseAction({
          studentUserId: selectedStudentId,
          poolCourseId: poolCourse.id,
          title: poolCourse.title,
          subjectArea: poolCourse.subjectArea,
          gradeLevel,
          credits: poolCourse.defaultCredits,
          status: "planned",
          notes: poolCourse.notes,
        });
        syncPlanState(updated);
        if (gradeLevel === 8) setShowEighthGrade(true);
        notify(`Added "${poolCourse.title}" to ${gradeLevelLabel(gradeLevel)}.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleCycleStatus(course: PlannedCourse) {
    if (!selectedStudentId) return;
    const next = nextCourseStatus(course.status);
    startTransition(async () => {
      try {
        const updated = await updatePlannedCourseAction({
          studentUserId: selectedStudentId,
          plannedCourseId: course.id,
          status: next,
        });
        syncPlanState(updated);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleMoveGrade(course: PlannedCourse, newGrade: PlanGradeLevel) {
    if (!selectedStudentId || newGrade === course.gradeLevel) return;
    startTransition(async () => {
      try {
        const updated = await updatePlannedCourseAction({
          studentUserId: selectedStudentId,
          plannedCourseId: course.id,
          gradeLevel: newGrade,
        });
        syncPlanState(updated);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleDeletePlannedCourse(course: PlannedCourse) {
    if (!selectedStudentId) return;
    startTransition(async () => {
      try {
        const updated = await deletePlannedCourseAction({
          studentUserId: selectedStudentId,
          plannedCourseId: course.id,
        });
        syncPlanState(updated);
        notify(`Removed "${course.title}" from plan.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleCreatePoolCourse(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = poolTitle.trim();
    const parsedCredits = Number(poolCredits);
    const parsedRecGrade = poolRecGrade ? (Number(poolRecGrade) as PlanGradeLevel) : null;

    if (!trimmedTitle) {
      setErrorMessage("Enter a course title to add to the pool.");
      return;
    }
    if (!Number.isFinite(parsedCredits) || parsedCredits < 0.25 || parsedCredits > 10) {
      setErrorMessage("Credits must be between 0.25 and 10.");
      return;
    }

    startTransition(async () => {
      try {
        const updatedPool = await createPoolCourseAction({
          title: trimmedTitle,
          subjectArea: poolSubject,
          defaultCredits: parsedCredits,
          recommendedGrade: parsedRecGrade,
          notes: poolNotes.trim() || null,
        });
        setPool(updatedPool);
        setPoolTitle("");
        setPoolNotes("");
        setPoolCredits("1");
        notify(`Added "${trimmedTitle}" to your household course pool.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleDeletePoolCourse(course: PoolCourse) {
    startTransition(async () => {
      try {
        const updatedPool = await deletePoolCourseAction({
          poolCourseId: course.id,
        });
        setPool(updatedPool);
        notify(`Removed "${course.title}" from your course pool.`);
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleSaveMilestones(nextMilestones: PlanMilestone[]) {
    if (!selectedStudentId) return;
    setMilestonesDraft(nextMilestones);
    startTransition(async () => {
      try {
        const updated = await saveHighSchoolMilestonesAction({
          studentUserId: selectedStudentId,
          milestones: nextMilestones,
        });
        syncPlanState(updated);
        notify("Saved graduation milestones.");
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    const label = newMilestoneLabel.trim();
    if (!label) return;
    const next: PlanMilestone[] = [
      ...milestonesDraft,
      {
        id: `custom-${Date.now()}`,
        label,
        category: newMilestoneCategory.trim() || "Custom",
        completed: false,
        notes: "",
      },
    ];
    setNewMilestoneLabel("");
    handleSaveMilestones(next);
  }

  const visibleGrades: PlanGradeLevel[] = showEighthGrade
    ? [8, 9, 10, 11, 12]
    : [9, 10, 11, 12];

  const filteredPool =
    poolFilterSubject === "all"
      ? pool
      : pool.filter((c) => c.subjectArea === poolFilterSubject);

  return (
    <div className="space-y-6">
      {/* Child selector & plan header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-black/10 p-4 dark:border-white/10">
        <div>
          <div className="text-xs font-medium uppercase tracking-wide text-black/50 dark:text-white/50">
            Saved Plan Per Student
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {students.map((student) => {
              const isSelected = student.id === selectedStudentId;
              return (
                <Link
                  key={student.id}
                  href={`/planner?student=${student.id}`}
                  className={
                    isSelected
                      ? "rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white"
                      : "rounded-md border border-black/15 px-3 py-1.5 text-sm text-black/75 hover:bg-black/5 dark:border-white/15 dark:text-white/80 dark:hover:bg-white/10"
                  }
                >
                  {student.name}
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <div className="text-xs text-black/50 dark:text-white/50">Track</div>
            <div className="font-medium">{plan.trackName}</div>
          </div>
          <div>
            <div className="text-xs text-black/50 dark:text-white/50">
              Total Planned Credits
            </div>
            <div className="font-semibold">
              {summary.totalCredits} / {summary.totalTarget}
              {summary.allRequirementsMet ? (
                <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Ready
                </span>
              ) : (
                <span className="ml-2 text-xs font-normal text-black/50 dark:text-white/50">
                  ({summary.totalRemaining} remaining)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs text-black/50 dark:text-white/50">
              Milestones
            </div>
            <div className="font-medium">
              {completedMilestonesCount} / {milestonesDraft.length}
            </div>
          </div>
        </div>
      </div>

      {/* Feedback / Error banner */}
      {feedback ? (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-50 px-4 py-2 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          {feedback}
        </div>
      ) : null}
      {errorMessage ? (
        <div className="rounded-md border border-red-500/30 bg-red-50 px-4 py-2 text-sm text-red-900 dark:bg-red-950/40 dark:text-red-200">
          {errorMessage}
        </div>
      ) : null}

      {/* Section tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-black/10 pb-2 dark:border-white/10">
        {(
          [
            { key: "plan", label: "4-Year Plan & Credits" },
            { key: "pool", label: `Course Pool (${pool.length})` },
            {
              key: "milestones",
              label: `Milestones (${completedMilestonesCount}/${milestonesDraft.length})`,
            },
          ] as { key: TabKey; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={
              activeTab === tab.key
                ? "rounded-md bg-black/10 px-3 py-1.5 text-sm font-medium dark:bg-white/15"
                : "rounded-md px-3 py-1.5 text-sm text-black/60 hover:bg-black/5 dark:text-white/60 dark:hover:bg-white/10"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: 4-YEAR PLAN & CREDIT REQUIREMENTS */}
      {activeTab === "plan" ? (
        <div className="space-y-6">
          {/* Credit Requirements Progress + Tweak Panel */}
          <section className="rounded-lg border border-black/10 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">
                  Credit Requirements ({selectedStudent?.name})
                </h2>
                <p className="text-xs text-black/60 dark:text-white/60">
                  Starts with Alabama’s 24-credit diploma standard. Customize credits per subject area anytime.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleApplyPreset("alabama_option_a")}
                  className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Alabama Option A (24)
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleApplyPreset("alabama_option_b")}
                  className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Alabama Option B Workforce (24)
                </button>
                <button
                  type="button"
                  onClick={() => setShowTargetEditor((v) => !v)}
                  className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  {showTargetEditor ? "Hide Editor" : "Customize Credits"}
                </button>
              </div>
            </div>

            {showTargetEditor ? (
              <div className="mt-4 rounded-md border border-black/10 bg-black/[0.02] p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="font-medium text-black/70 dark:text-white/70">
                      Plan / Track Name
                    </span>
                    <input
                      type="text"
                      value={trackName}
                      onChange={(e) => setTrackName(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="font-medium text-black/70 dark:text-white/70">
                      Target Graduation Year (optional)
                    </span>
                    <input
                      type="number"
                      min={2020}
                      max={2050}
                      placeholder="e.g. 2030"
                      value={graduationYearInput}
                      onChange={(e) => setGraduationYearInput(e.target.value)}
                      className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                    />
                  </label>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  {SUBJECT_AREAS.map((area) => (
                    <label key={area.key} className="block text-xs">
                      <span className="font-medium text-black/80 dark:text-white/80">
                        {area.shortLabel}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="20"
                        value={targetsDraft[area.key]}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setTargetsDraft((prev) => ({
                            ...prev,
                            [area.key]: Number.isFinite(val) && val >= 0 ? val : 0,
                          }));
                        }}
                        className="mt-1 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-black/60 dark:text-white/60">
                    Total Target Credits: <strong>{summary.totalTarget}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleSaveSettings}
                    className="rounded-md bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isPending ? "Saving…" : "Save Requirements"}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Subject progress bars */}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {summary.subjects.map((sub) => {
                const pct =
                  sub.target > 0
                    ? Math.min(100, Math.round((sub.total / sub.target) * 100))
                    : 100;
                return (
                  <div
                    key={sub.key}
                    className="rounded-md border border-black/10 p-3 dark:border-white/10"
                  >
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span>{sub.shortLabel}</span>
                      <span
                        className={
                          sub.met
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-black/70 dark:text-white/70"
                        }
                      >
                        {sub.total} / {sub.target}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                      <div
                        className={
                          sub.met
                            ? "h-full rounded-full bg-emerald-500"
                            : "h-full rounded-full bg-blue-500"
                        }
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1 text-[11px] text-black/50 dark:text-white/50">
                      {sub.met
                        ? "Requirement met"
                        : `${sub.remaining} credit${sub.remaining === 1 ? "" : "s"} needed`}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 4-Year Grid Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">4-Year Course Plan</h2>
            <label className="inline-flex items-center gap-2 text-xs text-black/70 dark:text-white/70">
              <input
                type="checkbox"
                checked={showEighthGrade}
                onChange={(e) => setShowEighthGrade(e.target.checked)}
              />
              Show 8th Grade (Prior HS Credit, e.g. Algebra I)
            </label>
          </div>

          {/* Grade Columns */}
          <div className="grid gap-4 md:grid-cols-2">
            {visibleGrades.map((grade) => {
              const gradeCourses = plan.plannedCourses.filter(
                (c) => c.gradeLevel === grade,
              );
              const gradeCredits = summary.creditsByGrade[grade];
              const isAddingHere = addingForGrade === grade;

              return (
                <div
                  key={grade}
                  className="flex flex-col rounded-lg border border-black/10 p-4 dark:border-white/10"
                >
                  <div className="flex items-center justify-between border-b border-black/10 pb-2 dark:border-white/10">
                    <div>
                      <h3 className="text-sm font-semibold">
                        {gradeLevelLabel(grade)}
                      </h3>
                      <p className="text-xs text-black/55 dark:text-white/55">
                        {gradeCredits} credit{gradeCredits === 1 ? "" : "s"} planned
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddingForGrade(isAddingHere ? null : grade);
                        setSelectedPoolId("");
                        setCustomCourseTitle("");
                      }}
                      className="rounded-md border border-black/15 px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
                    >
                      {isAddingHere ? "Cancel" : "+ Add Course"}
                    </button>
                  </div>

                  {isAddingHere ? (
                    <div className="mt-3 space-y-2.5 rounded-md border border-blue-500/30 bg-blue-50/40 p-3 text-xs dark:bg-blue-950/20">
                      <label className="block">
                        <span className="font-medium">Pick from Course Pool</span>
                        <select
                          value={selectedPoolId}
                          onChange={(e) => setSelectedPoolId(e.target.value)}
                          className="mt-1 w-full rounded-md border border-black/15 bg-background px-2 py-1.5 text-sm dark:border-white/15"
                        >
                          <option value="">— Or enter a custom course below —</option>
                          {pool.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title} ({getSubjectAreaMeta(p.subjectArea).shortLabel} ·{" "}
                              {p.defaultCredits} cr)
                            </option>
                          ))}
                        </select>
                      </label>

                      {!selectedPoolId ? (
                        <div className="space-y-2 border-t border-black/10 pt-2 dark:border-white/10">
                          <input
                            type="text"
                            placeholder="Custom course title (e.g. Dual Enrollment Calc)"
                            value={customCourseTitle}
                            onChange={(e) => setCustomCourseTitle(e.target.value)}
                            className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={customCourseSubject}
                              onChange={(e) =>
                                setCustomCourseSubject(
                                  e.target.value as SubjectAreaKey,
                                )
                              }
                              className="rounded-md border border-black/15 bg-background px-2 py-1.5 text-sm dark:border-white/15"
                            >
                              {SUBJECT_AREAS.map((s) => (
                                <option key={s.key} value={s.key}>
                                  {s.shortLabel}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              max="10"
                              value={customCourseCredits}
                              onChange={(e) =>
                                setCustomCourseCredits(e.target.value)
                              }
                              placeholder="Credits"
                              className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                            />
                          </div>
                          <input
                            type="text"
                            placeholder="Optional notes"
                            value={customCourseNotes}
                            onChange={(e) => setCustomCourseNotes(e.target.value)}
                            className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
                          />
                        </div>
                      ) : null}

                      <div className="flex justify-end">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAddCourseToPlan(grade)}
                          className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                          Add to {gradeLevelLabel(grade)}
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-3 space-y-2">
                    {gradeCourses.length === 0 ? (
                      <p className="py-4 text-center text-xs text-black/45 dark:text-white/45">
                        No courses planned yet for this grade.
                      </p>
                    ) : (
                      gradeCourses.map((course) => {
                        const meta = getSubjectAreaMeta(course.subjectArea);
                        return (
                          <div
                            key={course.id}
                            className="rounded-md border border-black/10 p-2.5 text-sm dark:border-white/10"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-medium">{course.title}</div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-black/60 dark:text-white/60">
                                  <span>{meta.shortLabel}</span>
                                  <span>·</span>
                                  <span>{course.credits} cr</span>
                                </div>
                                {course.notes ? (
                                  <div className="mt-1 text-xs text-black/50 dark:text-white/50">
                                    {course.notes}
                                  </div>
                                ) : null}
                              </div>

                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleCycleStatus(course)}
                                title="Click to change status"
                                className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusPillClasses(course.status)}`}
                              >
                                {statusLabel(course.status)}
                              </button>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-black/5 pt-2 text-xs dark:border-white/5">
                              <select
                                aria-label={`Move ${course.title} to grade`}
                                value={course.gradeLevel}
                                disabled={isPending}
                                onChange={(e) =>
                                  handleMoveGrade(
                                    course,
                                    Number(e.target.value) as PlanGradeLevel,
                                  )
                                }
                                className="rounded border border-black/15 bg-background px-1.5 py-0.5 text-xs dark:border-white/15"
                              >
                                {PLAN_GRADE_LEVELS.map((g) => (
                                  <option key={g} value={g}>
                                    {g === 8 ? "8th (Prior)" : `${g}th Grade`}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleDeletePlannedCourse(course)}
                                className="text-xs text-red-600 hover:underline dark:text-red-400"
                              >
                                Remove
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 2: HOUSEHOLD COURSE POOL */}
      {activeTab === "pool" ? (
        <div className="space-y-6">
          <form
            onSubmit={handleCreatePoolCourse}
            className="rounded-lg border border-black/10 p-4 dark:border-white/10"
          >
            <h2 className="text-base font-semibold">Add Course to Pool</h2>
            <p className="text-xs text-black/60 dark:text-white/60">
              Courses in your pool can be reused when planning high school for any of your children.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Course title (e.g. Apologia Biology)"
                value={poolTitle}
                onChange={(e) => setPoolTitle(e.target.value)}
                className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm sm:col-span-2 dark:border-white/15"
              />
              <select
                value={poolSubject}
                onChange={(e) => setPoolSubject(e.target.value as SubjectAreaKey)}
                className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
              >
                {SUBJECT_AREAS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.shortLabel}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.25"
                min="0.25"
                max="10"
                value={poolCredits}
                onChange={(e) => setPoolCredits(e.target.value)}
                placeholder="Credits"
                className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
              />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-4">
              <select
                value={poolRecGrade}
                onChange={(e) => setPoolRecGrade(e.target.value)}
                className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
              >
                <option value="">Any Grade</option>
                {PLAN_GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    Recommended: {g === 8 ? "8th" : `${g}th`}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Optional notes (curriculum, dual enrollment, etc.)"
                value={poolNotes}
                onChange={(e) => setPoolNotes(e.target.value)}
                className="rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm sm:col-span-2 dark:border-white/15"
              />
              <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Add to Pool
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-black/60 dark:text-white/60">
                Filter subject:
              </span>
              <select
                value={poolFilterSubject}
                onChange={(e) => setPoolFilterSubject(e.target.value)}
                className="rounded-md border border-black/15 bg-background px-2.5 py-1 text-sm dark:border-white/15"
              >
                <option value="all">All Subjects ({pool.length})</option>
                {SUBJECT_AREAS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-black/60 dark:text-white/60">
                Quick-add to {selectedStudent?.name}’s:
              </span>
              <select
                value={poolAddGrade}
                onChange={(e) =>
                  setPoolAddGrade(Number(e.target.value) as PlanGradeLevel)
                }
                className="rounded-md border border-black/15 bg-background px-2 py-1 text-sm dark:border-white/15"
              >
                {PLAN_GRADE_LEVELS.map((g) => (
                  <option key={g} value={g}>
                    {g === 8 ? "8th Grade" : `${g}th Grade`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/10">
            {filteredPool.length === 0 ? (
              <div className="p-6 text-center text-sm text-black/50 dark:text-white/50">
                No courses in this subject yet. Add one above.
              </div>
            ) : (
              filteredPool.map((course) => {
                const meta = getSubjectAreaMeta(course.subjectArea);
                return (
                  <div
                    key={course.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm"
                  >
                    <div>
                      <div className="font-medium">{course.title}</div>
                      <div className="text-xs text-black/60 dark:text-white/60">
                        {meta.label} · {course.defaultCredits} credit
                        {course.defaultCredits === 1 ? "" : "s"}
                        {course.recommendedGrade
                          ? ` · Suggested ${course.recommendedGrade}th`
                          : ""}
                        {course.notes ? ` · ${course.notes}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleQuickAddFromPool(course, poolAddGrade)
                        }
                        className="rounded-md border border-blue-600/40 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                      >
                        + Add to {poolAddGrade}th
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDeletePoolCourse(course)}
                        className="text-xs text-red-600 hover:underline dark:text-red-400"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {/* TAB 3: GRADUATION MILESTONES */}
      {activeTab === "milestones" ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-black/10 p-4 dark:border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold">
                  Graduation Milestones ({selectedStudent?.name})
                </h2>
                <p className="text-xs text-black/60 dark:text-white/60">
                  Track non-credit checkpoints like ACT/SAT scores, Alabama CCR indicators, Civics exam, FAFSA, and service hours.
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleSaveMilestones(milestonesDraft)}
                className="rounded-md bg-blue-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isPending ? "Saving…" : "Save Milestones"}
              </button>
            </div>

            <div className="mt-4 divide-y divide-black/10 dark:divide-white/10">
              {milestonesDraft.map((item, idx) => (
                <div key={item.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <label className="flex items-center gap-2.5 text-sm font-medium">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={(e) => {
                          const next = milestonesDraft.map((m, i) =>
                            i === idx ? { ...m, completed: e.target.checked } : m,
                          );
                          setMilestonesDraft(next);
                        }}
                      />
                      <span
                        className={
                          item.completed
                            ? "line-through text-black/50 dark:text-white/50"
                            : ""
                        }
                      >
                        {item.label}
                      </span>
                      <span className="rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-normal text-black/60 dark:bg-white/10 dark:text-white/60">
                        {item.category}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        const next = milestonesDraft.filter((_, i) => i !== idx);
                        handleSaveMilestones(next);
                      }}
                      className="text-xs text-red-600 hover:underline dark:text-red-400"
                    >
                      Remove
                    </button>
                  </div>

                  <input
                    type="text"
                    placeholder="Add score, date, or notes…"
                    value={item.notes}
                    onChange={(e) => {
                      const val = e.target.value;
                      setMilestonesDraft((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, notes: val } : m)),
                      );
                    }}
                    className="mt-2 w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-xs dark:border-white/15"
                  />
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddMilestone}
              className="mt-4 flex flex-wrap gap-2 border-t border-black/10 pt-4 dark:border-white/10"
            >
              <input
                type="text"
                placeholder="Add custom milestone (e.g. Dual Enrollment Orientation)"
                value={newMilestoneLabel}
                onChange={(e) => setNewMilestoneLabel(e.target.value)}
                className="flex-1 rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
              />
              <input
                type="text"
                placeholder="Category"
                value={newMilestoneCategory}
                onChange={(e) => setNewMilestoneCategory(e.target.value)}
                className="w-36 rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/15"
              />
              <button
                type="submit"
                disabled={isPending}
                className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
              >
                + Add Milestone
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
