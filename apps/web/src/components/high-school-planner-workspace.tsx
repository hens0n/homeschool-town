"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { MilestonesTab } from "@/components/high-school-planner/milestones-tab";
import { PlanTab } from "@/components/high-school-planner/plan-tab";
import { PoolTab } from "@/components/high-school-planner/pool-tab";
import {
  ALABAMA_TRACK_PRESETS,
  gradeLevelLabel,
  nextCourseStatus,
  summarizePlanCredits,
  type HighSchoolPlanRecord,
  type HonorsLevel,
  type PlanGradeLevel,
  type PlanMilestone,
  type PlannedCourse,
  type PlannerLinkedCourseOption,
  type PoolCourse,
  type SubjectAreaKey,
  type SubjectTargets,
  type TrackPresetKey,
} from "@/domain/high-school-planner";
import { plannerTranscriptHref } from "@/domain/transcript";
import type { PlannerStudentOption } from "@/server/high-school-planner";
import {
  addPlannedCourseAction,
  applyTrackPresetAction,
  createPoolCourseAction,
  deletePlannedCourseAction,
  deletePoolCourseAction,
  saveHighSchoolMilestonesAction,
  saveHighSchoolPlanSettingsAction,
  saveServiceHoursTargetAction,
  updatePlannedCourseAction,
} from "@/server/high-school-planner-actions";
import {
  computeServiceHoursProgress,
  serviceLogHref,
} from "@/domain/transcript-activities";

type TabKey = "plan" | "pool" | "milestones";

type Props = {
  householdName?: string;
  students: PlannerStudentOption[];
  selectedStudentId: string | null;
  initialPool: PoolCourse[];
  initialPlan: HighSchoolPlanRecord | null;
  availableCourses?: PlannerLinkedCourseOption[];
  volunteerHours?: number;
  verifiedVolunteerHours?: number;
  totalActivityHours?: number;
  honorsCount?: number;
};

export function HighSchoolPlannerWorkspace({
  householdName = "Homeschool Academy",
  students,
  selectedStudentId,
  initialPool,
  initialPlan,
  availableCourses = [],
  volunteerHours = 0,
  verifiedVolunteerHours = 0,
  totalActivityHours = 0,
  honorsCount = 0,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("plan");
  const [pool, setPool] = useState<PoolCourse[]>(initialPool);
  const [plan, setPlan] = useState<HighSchoolPlanRecord | null>(initialPlan);
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const [addingForGrade, setAddingForGrade] = useState<PlanGradeLevel | null>(null);
  const [selectedPoolId, setSelectedPoolId] = useState<string>("");
  const [customCourseTitle, setCustomCourseTitle] = useState("");
  const [customCourseSubject, setCustomCourseSubject] =
    useState<SubjectAreaKey>("english");
  const [customCourseCredits, setCustomCourseCredits] = useState("1");
  const [customCourseNotes, setCustomCourseNotes] = useState("");
  const [showEighthGrade, setShowEighthGrade] = useState(
    () => initialPlan?.plannedCourses.some((c) => c.gradeLevel === 8) ?? false,
  );

  const [poolFilterSubject, setPoolFilterSubject] = useState<string>("all");
  const [poolTitle, setPoolTitle] = useState("");
  const [poolSubject, setPoolSubject] = useState<SubjectAreaKey>("electives");
  const [poolCredits, setPoolCredits] = useState("1");
  const [poolRecGrade, setPoolRecGrade] = useState<string>("9");
  const [poolNotes, setPoolNotes] = useState("");
  const [poolAddGrade, setPoolAddGrade] = useState<PlanGradeLevel>(9);

  const [milestonesDraft, setMilestonesDraft] = useState<PlanMilestone[]>(
    initialPlan?.milestones ?? [],
  );
  const [newMilestoneLabel, setNewMilestoneLabel] = useState("");
  const [newMilestoneCategory, setNewMilestoneCategory] = useState("Custom");
  const [serviceTargetInput, setServiceTargetInput] = useState(
    initialPlan?.serviceHoursTarget != null
      ? String(initialPlan.serviceHoursTarget)
      : "",
  );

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
    setServiceTargetInput(
      updated.serviceHoursTarget != null
        ? String(updated.serviceHoursTarget)
        : "",
    );
    setTargetsDraft(updated.subjectTargets);
    setMilestonesDraft(updated.milestones);
  }

  function handleSaveServiceTarget() {
    if (!selectedStudentId) return;
    const trimmed = serviceTargetInput.trim();
    const parsed = trimmed ? Number(trimmed) : null;
    if (
      parsed !== null &&
      (!Number.isFinite(parsed) || parsed < 0 || parsed > 5000)
    ) {
      setErrorMessage("Service hours target must be between 0 and 5000.");
      return;
    }
    startTransition(async () => {
      try {
        const updated = await saveServiceHoursTargetAction({
          studentUserId: selectedStudentId,
          serviceHoursTarget: parsed && parsed > 0 ? parsed : null,
        });
        syncPlanState(updated);
        notify("Saved community service hours goal.");
      } catch (err) {
        notifyError(err);
      }
    });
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

  function handleLinkCourse(course: PlannedCourse, courseId: string | null) {
    if (!selectedStudentId) return;
    startTransition(async () => {
      try {
        const updated = await updatePlannedCourseAction({
          studentUserId: selectedStudentId,
          plannedCourseId: course.id,
          courseId,
        });
        syncPlanState(updated);
        notify(
          courseId
            ? `Linked "${course.title}" to enrolled course.`
            : `Unlinked "${course.title}".`,
        );
      } catch (err) {
        notifyError(err);
      }
    });
  }

  function handleChangeHonorsLevel(
    course: PlannedCourse,
    honorsLevel: HonorsLevel,
  ) {
    if (!selectedStudentId || honorsLevel === (course.honorsLevel ?? "standard")) {
      return;
    }
    startTransition(async () => {
      try {
        const updated = await updatePlannedCourseAction({
          studentUserId: selectedStudentId,
          plannedCourseId: course.id,
          honorsLevel,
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

  return (
    <div className="space-y-6">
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
          <div>
            <div className="text-xs text-black/50 dark:text-white/50">
              Service Hours
            </div>
            <Link
              href={`/logs?student=${selectedStudentId}&tab=activities`}
              className="font-medium text-accent hover:underline"
            >
              {volunteerHours}h
              {plan.serviceHoursTarget ? ` / ${plan.serviceHoursTarget}h` : " logged"}
            </Link>
            {verifiedVolunteerHours > 0 ? (
              <div className="text-[11px] text-success">
                {verifiedVolunteerHours}h verified
              </div>
            ) : null}
          </div>
          <Link
            href={
              plannerTranscriptHref({
                studentId: selectedStudentId,
                schoolName: householdName,
              }) ?? "/profile"
            }
            className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            4-Year Transcript
          </Link>
        </div>
      </div>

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

      {activeTab === "plan" ? (
        <PlanTab
          studentName={selectedStudent?.name}
          plan={plan}
          pool={pool}
          summary={summary}
          isPending={isPending}
          trackName={trackName}
          onTrackNameChange={setTrackName}
          graduationYearInput={graduationYearInput}
          onGraduationYearChange={setGraduationYearInput}
          targetsDraft={targetsDraft}
          onTargetsDraftChange={setTargetsDraft}
          showTargetEditor={showTargetEditor}
          onToggleTargetEditor={() => setShowTargetEditor((v) => !v)}
          onApplyPreset={handleApplyPreset}
          onSaveSettings={handleSaveSettings}
          showEighthGrade={showEighthGrade}
          onShowEighthGradeChange={setShowEighthGrade}
          addingForGrade={addingForGrade}
          onToggleAddForGrade={(grade) => {
            setAddingForGrade(grade);
            setSelectedPoolId("");
            setCustomCourseTitle("");
          }}
          selectedPoolId={selectedPoolId}
          onSelectedPoolIdChange={setSelectedPoolId}
          customCourseTitle={customCourseTitle}
          onCustomCourseTitleChange={setCustomCourseTitle}
          customCourseSubject={customCourseSubject}
          onCustomCourseSubjectChange={setCustomCourseSubject}
          customCourseCredits={customCourseCredits}
          onCustomCourseCreditsChange={setCustomCourseCredits}
          customCourseNotes={customCourseNotes}
          onCustomCourseNotesChange={setCustomCourseNotes}
          onAddCourseToPlan={handleAddCourseToPlan}
          onCycleStatus={handleCycleStatus}
          onMoveGrade={handleMoveGrade}
          onLinkCourse={handleLinkCourse}
          onChangeHonorsLevel={handleChangeHonorsLevel}
          availableCourses={availableCourses}
          onDeletePlannedCourse={handleDeletePlannedCourse}
        />
      ) : null}

      {activeTab === "pool" ? (
        <PoolTab
          studentName={selectedStudent?.name}
          pool={pool}
          isPending={isPending}
          poolFilterSubject={poolFilterSubject}
          onPoolFilterSubjectChange={setPoolFilterSubject}
          poolTitle={poolTitle}
          onPoolTitleChange={setPoolTitle}
          poolSubject={poolSubject}
          onPoolSubjectChange={setPoolSubject}
          poolCredits={poolCredits}
          onPoolCreditsChange={setPoolCredits}
          poolRecGrade={poolRecGrade}
          onPoolRecGradeChange={setPoolRecGrade}
          poolNotes={poolNotes}
          onPoolNotesChange={setPoolNotes}
          poolAddGrade={poolAddGrade}
          onPoolAddGradeChange={setPoolAddGrade}
          onCreatePoolCourse={handleCreatePoolCourse}
          onQuickAddFromPool={handleQuickAddFromPool}
          onDeletePoolCourse={handleDeletePoolCourse}
        />
      ) : null}

      {activeTab === "milestones" ? (
        <MilestonesTab
          studentName={selectedStudent?.name}
          studentId={selectedStudentId}
          milestonesDraft={milestonesDraft}
          onMilestonesDraftChange={setMilestonesDraft}
          newMilestoneLabel={newMilestoneLabel}
          onNewMilestoneLabelChange={setNewMilestoneLabel}
          newMilestoneCategory={newMilestoneCategory}
          onNewMilestoneCategoryChange={setNewMilestoneCategory}
          isPending={isPending}
          onSaveMilestones={handleSaveMilestones}
          onAddMilestone={handleAddMilestone}
          serviceProgress={computeServiceHoursProgress({
            loggedHours: volunteerHours,
            verifiedHours: verifiedVolunteerHours,
            targetHours: plan.serviceHoursTarget ?? null,
          })}
          totalActivityHours={totalActivityHours}
          honorsCount={honorsCount}
          serviceTargetInput={serviceTargetInput}
          onServiceTargetInputChange={setServiceTargetInput}
          onSaveServiceTarget={handleSaveServiceTarget}
          serviceLogUrl={
            serviceLogHref({
              studentId: selectedStudentId,
              schoolName: householdName,
            }) ?? `/logs?student=${selectedStudentId}&tab=activities`
          }
        />
      ) : null}
    </div>
  );
}
