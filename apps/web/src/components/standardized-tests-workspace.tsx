"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ScoreProgressionChart } from "@/components/standardized-tests/score-progression-chart";
import { SectionBreakdownCard } from "@/components/standardized-tests/section-breakdown-card";
import {
  HONORS_LEVELS,
  SUBJECT_AREAS,
  honorsLevelLabel,
  honorsLevelShortLabel,
  isHonorsLevel,
} from "@/domain/high-school-planner";
import {
  EXAM_TYPES,
  EXTERNAL_RECORD_TYPES,
  REVIEWER_ROLE_TYPES,
  REVIEWER_STATUSES,
  examTypeLabel,
  examTypeMeta,
  externalRecordTypeLabel,
  formatScoreShort,
  reviewerRoleLabel,
  reviewerStatusLabel,
  type TestSectionScore,
  type summarizeStandardizedTests,
} from "@/domain/standardized-tests";
import {
  createExternalCourseAction,
  createExternalReviewerAction,
  createStandardizedTestAction,
  deleteExternalCourseAction,
  deleteExternalReviewerAction,
  deleteStandardizedTestAction,
  toggleExternalCourseTranscriptAction,
  toggleStandardizedTestTranscriptAction,
  updateExternalReviewerStatusAction,
} from "@/server/standardized-tests-actions";

export type StandardizedTestsWorkspaceProps = {
  students: Array<{ id: string; name: string }>;
  selectedStudentId: string | null;
  selectedStudentName: string | null;
  tests: Array<{
    id: string;
    examType: string;
    label: string;
    testDate: string;
    compositeScore: number | null;
    maxScore: number;
    targetScore: number | null;
    percentile: number | null;
    sections: TestSectionScore[];
    includeOnTranscript: boolean;
    notes: string | null;
  }>;
  externalCourses: Array<{
    id: string;
    courseTitle: string;
    providerName: string;
    recordType: string;
    subjectArea: string;
    gradeLevel: number | null;
    credits: number;
    honorsLevel: string;
    gradeDisplay: string;
    gpaPoints: number | null;
    includeOnTranscript: boolean;
    notes: string | null;
  }>;
  reviewers: Array<{
    id: string;
    studentUserId: string | null;
    name: string;
    email: string | null;
    roleType: string;
    accessLevel: string;
    courseOrScope: string;
    reviewDate: string | null;
    status: string;
    notes: string | null;
  }>;
  summary: ReturnType<typeof summarizeStandardizedTests>;
  externalCreditsSummary: { totalCredits: number; transcriptCredits: number };
  milestoneLinked: boolean;
};

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const GRADE_LEVEL_OPTIONS = [8, 9, 10, 11, 12] as const;

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTH_LABELS[monthIdx];
  if (!month || Number.isNaN(day)) return iso;
  return `${month} ${day}, ${year}`;
}

function formatCredits(credits: number): string {
  if (!Number.isFinite(credits)) return "0";
  if (Number.isInteger(credits)) return String(credits);
  return String(Math.round(credits * 100) / 100);
}

function subjectShortLabel(key: string): string {
  return SUBJECT_AREAS.find((s) => s.key === key)?.shortLabel ?? key;
}

function accessLevelLabel(level: string): string {
  if (level === "can_grade") return "Can Grade";
  return "Read-Only";
}

function reviewerStatusPillClass(status: string): string {
  if (status === "completed") return "bg-success-soft text-success";
  if (status === "active") return "bg-accent-soft text-accent";
  if (status === "scheduled") return "bg-warning-soft text-warning";
  return "bg-surface-muted text-muted";
}

function sectionPlaceholdersForExam(examType: string): {
  firstName: string;
  secondName: string;
  sectionMax: string;
} {
  if (
    examType === "sat" ||
    examType === "psat_nmsqt" ||
    examType === "psat_10" ||
    examType === "psat_8_9"
  ) {
    const halfMax = Math.round(examTypeMeta(examType).defaultMax / 2);
    return {
      firstName: "Reading & Writing",
      secondName: "Math",
      sectionMax: String(halfMax),
    };
  }
  if (examType === "act") {
    return { firstName: "English", secondName: "Math", sectionMax: "36" };
  }
  if (examType === "clt") {
    return {
      firstName: "Verbal Reasoning",
      secondName: "Quantitative Reasoning",
      sectionMax: "40",
    };
  }
  return { firstName: "Section 1", secondName: "Section 2", sectionMax: "100" };
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function todayDateISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function TrashIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M2.5 4h11M6 4V2.75A.75.75 0 0 1 6.75 2h2.5a.75.75 0 0 1 .75.75V4m2 0-.55 9.1A1 1 0 0 1 10.45 14h-4.9a1 1 0 0 1-1-.9L4 4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <path
        d="M8 3v10M3 8h10"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StandardizedTestsWorkspace({
  students,
  selectedStudentId,
  selectedStudentName,
  tests,
  externalCourses,
  reviewers,
  summary,
  externalCreditsSummary,
  milestoneLinked,
}: StandardizedTestsWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Panel toggles
  const [showTestForm, setShowTestForm] = useState(false);
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [showReviewerForm, setShowReviewerForm] = useState(false);

  // Test form state
  const [testExamType, setTestExamType] = useState<string>("sat");
  const [testLabel, setTestLabel] = useState("");
  const [testDate, setTestDate] = useState("");
  const [testComposite, setTestComposite] = useState("");
  const [testMaxScore, setTestMaxScore] = useState(
    String(examTypeMeta("sat").defaultMax),
  );
  const [testTargetScore, setTestTargetScore] = useState("");
  const [testPercentile, setTestPercentile] = useState("");
  const [sec1Name, setSec1Name] = useState("");
  const [sec1Score, setSec1Score] = useState("");
  const [sec1Max, setSec1Max] = useState("800");
  const [sec2Name, setSec2Name] = useState("");
  const [sec2Score, setSec2Score] = useState("");
  const [sec2Max, setSec2Max] = useState("800");
  const [testIncludeOnTranscript, setTestIncludeOnTranscript] = useState(true);
  const [testNotes, setTestNotes] = useState("");

  // External course form state
  const [courseTitle, setCourseTitle] = useState("");
  const [providerName, setProviderName] = useState("");
  const [recordType, setRecordType] = useState<string>("coop");
  const [subjectArea, setSubjectArea] = useState<string>("electives");
  const [gradeLevel, setGradeLevel] = useState<string>("10");
  const [credits, setCredits] = useState("1");
  const [honorsLevel, setHonorsLevel] = useState<string>("standard");
  const [gradeDisplay, setGradeDisplay] = useState("");
  const [gpaPoints, setGpaPoints] = useState("");
  const [courseIncludeOnTranscript, setCourseIncludeOnTranscript] = useState(true);
  const [courseNotes, setCourseNotes] = useState("");

  // Reviewer form state
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [reviewerRoleType, setReviewerRoleType] = useState<string>("coop_teacher");
  const [reviewerAccessLevel, setReviewerAccessLevel] = useState<string>("can_grade");
  const [reviewerScope, setReviewerScope] = useState("");
  const [reviewerDate, setReviewerDate] = useState("");
  const [reviewerStatus, setReviewerStatus] = useState<string>("invited");
  const [reviewerNotes, setReviewerNotes] = useState("");

  function notifySuccess(message: string) {
    setErrorMessage(null);
    setFeedback(message);
  }

  function notifyError(message: string) {
    setFeedback(null);
    setErrorMessage(message);
  }

  function openTestForm() {
    setShowTestForm((prev) => {
      const next = !prev;
      if (next && !testDate) {
        setTestDate(todayDateISO());
      }
      return next;
    });
  }

  function handleExamTypeChange(nextType: string) {
    setTestExamType(nextType);
    const meta = examTypeMeta(nextType);
    setTestMaxScore(String(meta.defaultMax));
    const sectionDefaults = sectionPlaceholdersForExam(nextType);
    setSec1Max(sectionDefaults.sectionMax);
    setSec2Max(sectionDefaults.sectionMax);
  }

  function resetTestForm() {
    setTestExamType("sat");
    setTestLabel("");
    setTestDate(todayDateISO());
    setTestComposite("");
    setTestMaxScore(String(examTypeMeta("sat").defaultMax));
    setTestTargetScore("");
    setTestPercentile("");
    setSec1Name("");
    setSec1Score("");
    setSec1Max("800");
    setSec2Name("");
    setSec2Score("");
    setSec2Max("800");
    setTestIncludeOnTranscript(true);
    setTestNotes("");
  }

  function resetCourseForm() {
    setCourseTitle("");
    setProviderName("");
    setRecordType("coop");
    setSubjectArea("electives");
    setGradeLevel("10");
    setCredits("1");
    setHonorsLevel("standard");
    setGradeDisplay("");
    setGpaPoints("");
    setCourseIncludeOnTranscript(true);
    setCourseNotes("");
  }

  function resetReviewerForm() {
    setReviewerName("");
    setReviewerEmail("");
    setReviewerRoleType("coop_teacher");
    setReviewerAccessLevel("can_grade");
    setReviewerScope("");
    setReviewerDate("");
    setReviewerStatus("invited");
    setReviewerNotes("");
  }

  function handleCreateTest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedStudentId) {
      notifyError("Select a student before logging a test score.");
      return;
    }

    const label = testLabel.trim();
    if (!label) {
      notifyError("Please enter a label for this exam (e.g., Fall PSAT/NMSQT).");
      return;
    }
    if (!testDate) {
      notifyError("Please select a test date.");
      return;
    }

    const maxScore = Number(testMaxScore);
    if (!Number.isFinite(maxScore) || maxScore <= 0) {
      notifyError("Max score must be a positive number.");
      return;
    }

    const compositeScore = parseOptionalNumber(testComposite);
    if (compositeScore !== null && (Number.isNaN(compositeScore) || compositeScore < 0)) {
      notifyError("Composite score must be a valid non-negative number.");
      return;
    }

    if (compositeScore !== null && compositeScore > maxScore) {
      notifyError("Composite score cannot exceed max score.");
      return;
    }

    const targetScore = parseOptionalNumber(testTargetScore);
    if (targetScore !== null && (Number.isNaN(targetScore) || targetScore <= 0)) {
      notifyError("Target score must be a valid positive number.");
      return;
    }

    const percentile = parseOptionalNumber(testPercentile);
    if (
      percentile !== null &&
      (Number.isNaN(percentile) || percentile < 1 || percentile > 99)
    ) {
      notifyError("Percentile must be between 1 and 99.");
      return;
    }

    const sections: TestSectionScore[] = [];
    const sectionInputs = [
      { name: sec1Name, score: sec1Score, max: sec1Max },
      { name: sec2Name, score: sec2Score, max: sec2Max },
    ];
    for (const row of sectionInputs) {
      const trimmedName = row.name.trim();
      const trimmedScore = row.score.trim();
      if (!trimmedName && !trimmedScore) continue;
      if (!trimmedName || !trimmedScore) {
        notifyError("Complete both name and score for each optional section you add.");
        return;
      }
      const parsedScore = Number(trimmedScore);
      const parsedMax = Number(row.max);
      if (!Number.isFinite(parsedScore) || parsedScore < 0) {
        notifyError(`Section "${trimmedName}" score must be a valid number.`);
        return;
      }
      if (!Number.isFinite(parsedMax) || parsedMax <= 0) {
        notifyError(`Section "${trimmedName}" max score must be positive.`);
        return;
      }
      sections.push({
        name: trimmedName,
        score: parsedScore,
        maxScore: parsedMax,
      });
    }

    startTransition(async () => {
      try {
        const result = await createStandardizedTestAction({
          studentUserId: selectedStudentId,
          examType: testExamType,
          label,
          testDate,
          compositeScore,
          maxScore,
          targetScore,
          percentile,
          sections,
          includeOnTranscript: testIncludeOnTranscript,
          notes: testNotes.trim() || null,
        });
        if (!result.ok) {
          notifyError(result.error ?? "Could not save test score.");
          return;
        }
        resetTestForm();
        setShowTestForm(false);
        notifySuccess(`Logged "${label}" test score.`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while saving test score.");
      }
    });
  }

  function handleToggleTestTranscript(id: string, current: boolean) {
    startTransition(async () => {
      try {
        const result = await toggleStandardizedTestTranscriptAction(
          id,
          !current,
        );
        if (!result.ok) {
          notifyError(result.error ?? "Could not update transcript setting.");
          return;
        }
        notifySuccess(
          !current
            ? "Test score added to transcript summary."
            : "Test score hidden from transcript summary.",
        );
        router.refresh();
      } catch {
        notifyError("Unexpected error while updating transcript setting.");
      }
    });
  }

  function handleDeleteTest(id: string, label: string) {
    startTransition(async () => {
      try {
        const result = await deleteStandardizedTestAction(id);
        if (!result.ok) {
          notifyError(result.error ?? "Could not delete test score.");
          return;
        }
        notifySuccess(`Deleted "${label}".`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while deleting test score.");
      }
    });
  }

  function handleCreateCourse(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedStudentId) {
      notifyError("Select a student before adding an external course.");
      return;
    }

    const title = courseTitle.trim();
    const provider = providerName.trim();
    if (!title || !provider) {
      notifyError("Course title and provider name are required.");
      return;
    }

    const parsedCredits = Number(credits);
    if (!Number.isFinite(parsedCredits) || parsedCredits <= 0) {
      notifyError("Credits must be a positive number.");
      return;
    }

    const parsedGradeLevel = gradeLevel ? Number(gradeLevel) : null;
    if (parsedGradeLevel !== null && Number.isNaN(parsedGradeLevel)) {
      notifyError("Select a valid grade level.");
      return;
    }

    const parsedGpa = parseOptionalNumber(gpaPoints);
    if (parsedGpa !== null && (Number.isNaN(parsedGpa) || parsedGpa < 0 || parsedGpa > 5)) {
      notifyError("GPA points must be between 0.0 and 5.0, or left blank for Pass/Fail.");
      return;
    }

    const gradeText = gradeDisplay.trim();
    if (!gradeText) {
      notifyError("Enter a grade display value (e.g., A, 94%, or Pass).");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createExternalCourseAction({
          studentUserId: selectedStudentId,
          courseTitle: title,
          providerName: provider,
          recordType,
          subjectArea,
          gradeLevel: parsedGradeLevel,
          credits: parsedCredits,
          honorsLevel,
          gradeDisplay: gradeText,
          gpaPoints: parsedGpa,
          includeOnTranscript: courseIncludeOnTranscript,
          notes: courseNotes.trim() || null,
        });
        if (!result.ok) {
          notifyError(result.error ?? "Could not add external course.");
          return;
        }
        resetCourseForm();
        setShowCourseForm(false);
        notifySuccess(`Added external course "${title}".`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while adding external course.");
      }
    });
  }

  function handleToggleCourseTranscript(id: string, current: boolean) {
    startTransition(async () => {
      try {
        const result = await toggleExternalCourseTranscriptAction(
          id,
          !current,
        );
        if (!result.ok) {
          notifyError(result.error ?? "Could not update transcript setting.");
          return;
        }
        notifySuccess(
          !current
            ? "Course included on transcript."
            : "Course excluded from transcript.",
        );
        router.refresh();
      } catch {
        notifyError("Unexpected error while updating course setting.");
      }
    });
  }

  function handleDeleteCourse(id: string, title: string) {
    startTransition(async () => {
      try {
        const result = await deleteExternalCourseAction(id);
        if (!result.ok) {
          notifyError(result.error ?? "Could not delete external course.");
          return;
        }
        notifySuccess(`Removed "${title}".`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while deleting external course.");
      }
    });
  }

  function handleCreateReviewer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const name = reviewerName.trim();
    const scope = reviewerScope.trim();
    if (!name || !scope) {
      notifyError("Reviewer name and course/scope are required.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await createExternalReviewerAction({
          studentUserId: selectedStudentId,
          name,
          email: reviewerEmail.trim() || null,
          roleType: reviewerRoleType,
          accessLevel: reviewerAccessLevel,
          courseOrScope: scope,
          reviewDate: reviewerDate || null,
          status: reviewerStatus,
          notes: reviewerNotes.trim() || null,
        });
        if (!result.ok) {
          notifyError(result.error ?? "Could not save reviewer.");
          return;
        }
        resetReviewerForm();
        setShowReviewerForm(false);
        notifySuccess(`Added reviewer "${name}".`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while saving reviewer.");
      }
    });
  }

  function handleReviewerStatusChange(id: string, status: string) {
    startTransition(async () => {
      try {
        const result = await updateExternalReviewerStatusAction(id, status);
        if (!result.ok) {
          notifyError(result.error ?? "Could not update reviewer status.");
          return;
        }
        notifySuccess(`Updated reviewer status to ${reviewerStatusLabel(status)}.`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while updating reviewer status.");
      }
    });
  }

  function handleDeleteReviewer(id: string, name: string) {
    startTransition(async () => {
      try {
        const result = await deleteExternalReviewerAction(id);
        if (!result.ok) {
          notifyError(result.error ?? "Could not remove reviewer.");
          return;
        }
        notifySuccess(`Removed "${name}".`);
        router.refresh();
      } catch {
        notifyError("Unexpected error while removing reviewer.");
      }
    });
  }

  const sectionPlaceholders = sectionPlaceholdersForExam(testExamType);

  const latestSectionTest =
    [...tests]
      .filter((t) => t.sections.length > 0)
      .sort((a, b) => b.testDate.localeCompare(a.testDate))[0] ?? null;

  const bestSatDetail = (() => {
    if (!summary.bestSatFamily) return "No SAT or PSAT logged yet";
    const parts: string[] = [examTypeLabel(summary.bestSatFamily.examType)];
    if (summary.bestSatFamily.percentile != null) {
      parts.push(`${summary.bestSatFamily.percentile}th %ile`);
    }
    if (summary.satGain != null && summary.satGain !== 0) {
      const sign = summary.satGain > 0 ? "+" : "";
      parts.push(`${sign}${summary.satGain} gain`);
    }
    return parts.join(" · ");
  })();

  const bestActDetail = (() => {
    if (!summary.bestAct) {
      return milestoneLinked ? "Linked to ACT/SAT milestone" : "No ACT score logged yet";
    }
    const parts: string[] = [];
    if (summary.bestAct.targetScore != null) {
      parts.push(`Target ${summary.bestAct.targetScore}`);
    } else if (summary.bestAct.percentile != null) {
      parts.push(`${summary.bestAct.percentile}th %ile`);
    }
    if (milestoneLinked) {
      parts.push("Milestone linked");
    }
    return parts.length > 0 ? parts.join(" · ") : "Out of 36";
  })();

  return (
    <div className="space-y-6">
      {/* Top action header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Standardized Tests &amp; External Records
          </h1>
          <p className="mt-1 text-sm text-muted">
            {selectedStudentName
              ? `Track exam scores, co-op and dual-enrollment credits, and outside reviewers for ${selectedStudentName}.`
              : "Track exam scores, co-op and dual-enrollment credits, and outside reviewers."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="ui-btn-secondary"
            onClick={() => setShowReviewerForm((prev) => !prev)}
            aria-expanded={showReviewerForm}
          >
            <PlusIcon />
            <span>Invite Co-op Teacher</span>
          </button>
          <button
            type="button"
            className="ui-btn-primary"
            onClick={openTestForm}
            aria-expanded={showTestForm}
          >
            <PlusIcon />
            <span>Log Test Score</span>
          </button>
        </div>
      </div>

      {/* Compact student switcher pills */}
      {students.length > 0 ? (
        <nav aria-label="Select student" className="flex flex-wrap items-center gap-2">
          {students.map((student) => {
            const isSelected = student.id === selectedStudentId;
            return (
              <Link
                key={student.id}
                href={`/planner/tests?student=${encodeURIComponent(student.id)}`}
                aria-current={isSelected ? "page" : undefined}
                className={
                  isSelected
                    ? "rounded-full bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                    : "rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                }
              >
                {student.name}
              </Link>
            );
          })}
        </nav>
      ) : null}

      {/* Inline feedback / error banners */}
      {feedback ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-success/25 bg-success-soft px-3.5 py-2.5 text-sm text-success"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline underline-offset-2 hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-xs font-medium underline underline-offset-2 hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* 4 KPI cards */}
      <section
        aria-label="Testing and external credit summary"
        className="grid grid-cols-2 gap-3.5 sm:grid-cols-4"
      >
        <div className="ui-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              Best PSAT / SAT
            </p>
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-accent"
            />
          </div>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-accent">
            {summary.bestSatFamily?.compositeScore ?? "—"}
          </p>
          <p className="mt-2 text-xs text-muted">{bestSatDetail}</p>
        </div>

        <div className="ui-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              Best ACT
            </p>
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-success"
            />
          </div>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-success">
            {summary.bestAct?.compositeScore ?? "—"}
          </p>
          <p className="mt-2 text-xs text-muted">{bestActDetail}</p>
        </div>

        <div className="ui-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              AP Exams Logged
            </p>
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-muted/50"
            />
          </div>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-foreground">
            {summary.apCount}
          </p>
          <p className="mt-2 text-xs text-muted">
            {summary.apCount === 1 ? "1 exam recorded" : `${summary.apCount} exams recorded`}
          </p>
        </div>

        <div className="ui-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">
              External Credits
            </p>
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full bg-warning"
            />
          </div>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-warning">
            {formatCredits(externalCreditsSummary.totalCredits)}
          </p>
          <p className="mt-2 text-xs text-muted">
            {formatCredits(externalCreditsSummary.transcriptCredits)} on transcript
          </p>
        </div>
      </section>

      {/* 2-column Analytics row */}
      <section
        aria-label="Score analytics"
        className="grid gap-5 lg:grid-cols-[1.25fr_1fr]"
      >
        <ScoreProgressionChart
          studentName={selectedStudentName ?? "Student"}
          progression={summary.satProgression}
          targetScore={summary.satTargetScore}
          milestoneLinked={milestoneLinked}
        />
        <SectionBreakdownCard
          testLabel={latestSectionTest?.label ?? null}
          testDate={latestSectionTest?.testDate ?? null}
          compositeLabel={
            latestSectionTest
              ? formatScoreShort(
                  latestSectionTest.compositeScore,
                  latestSectionTest.maxScore,
                )
              : null
          }
          sections={latestSectionTest?.sections ?? []}
          includeOnTranscript={latestSectionTest?.includeOnTranscript}
          onToggleTranscript={
            latestSectionTest
              ? () =>
                  handleToggleTestTranscript(
                    latestSectionTest.id,
                    latestSectionTest.includeOnTranscript,
                  )
              : undefined
          }
          isPending={isPending}
        />
      </section>

      {/* Standardized Test History Card */}
      <section className="ui-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Standardized Test History
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              SAT, PSAT, ACT, CLT, AP, and state assessment scores. Toggle which scores appear on official transcripts.
            </p>
          </div>
          <button
            type="button"
            className="ui-btn-secondary self-start sm:self-auto"
            onClick={openTestForm}
            aria-expanded={showTestForm}
          >
            <PlusIcon />
            <span>{showTestForm ? "Close Form" : "Log Test Score"}</span>
          </button>
        </div>

        {showTestForm ? (
          <form
            onSubmit={handleCreateTest}
            className="space-y-4 border-b border-border bg-surface-muted/40 px-5 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="test-exam-type"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Exam Type
                </label>
                <select
                  id="test-exam-type"
                  value={testExamType}
                  onChange={(e) => handleExamTypeChange(e.target.value)}
                  className="ui-input"
                >
                  {EXAM_TYPES.map((exam) => (
                    <option key={exam.key} value={exam.key}>
                      {exam.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="test-label"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Label
                </label>
                <input
                  id="test-label"
                  type="text"
                  value={testLabel}
                  onChange={(e) => setTestLabel(e.target.value)}
                  placeholder="e.g., Fall PSAT / NMSQT or AP Biology"
                  required
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="test-date"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Test Date
                </label>
                <input
                  id="test-date"
                  type="date"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                  required
                  className="ui-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="test-composite"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Composite Score
                </label>
                <input
                  id="test-composite"
                  type="number"
                  step="any"
                  min="0"
                  value={testComposite}
                  onChange={(e) => setTestComposite(e.target.value)}
                  placeholder="Optional if pending"
                  className="ui-input tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="test-max"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Max Score
                </label>
                <input
                  id="test-max"
                  type="number"
                  step="any"
                  min="1"
                  required
                  value={testMaxScore}
                  onChange={(e) => setTestMaxScore(e.target.value)}
                  className="ui-input tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="test-target"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Target Score
                </label>
                <input
                  id="test-target"
                  type="number"
                  step="any"
                  min="1"
                  value={testTargetScore}
                  onChange={(e) => setTestTargetScore(e.target.value)}
                  placeholder="Optional"
                  className="ui-input tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="test-percentile"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Percentile (1–99)
                </label>
                <input
                  id="test-percentile"
                  type="number"
                  step="1"
                  min="1"
                  max="99"
                  value={testPercentile}
                  onChange={(e) => setTestPercentile(e.target.value)}
                  placeholder="Optional"
                  className="ui-input tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3.5">
              <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-muted">
                Optional Section Scores
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="grid grid-cols-[1fr_76px_76px] gap-2">
                  <div>
                    <label
                      htmlFor="sec1-name"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Section 1 Name
                    </label>
                    <input
                      id="sec1-name"
                      type="text"
                      value={sec1Name}
                      onChange={(e) => setSec1Name(e.target.value)}
                      placeholder={sectionPlaceholders.firstName}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec1-score"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Score
                    </label>
                    <input
                      id="sec1-score"
                      type="number"
                      step="any"
                      min="0"
                      value={sec1Score}
                      onChange={(e) => setSec1Score(e.target.value)}
                      placeholder="0"
                      className="ui-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec1-max"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Max
                    </label>
                    <input
                      id="sec1-max"
                      type="number"
                      step="any"
                      min="1"
                      value={sec1Max}
                      onChange={(e) => setSec1Max(e.target.value)}
                      className="ui-input tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_76px_76px] gap-2">
                  <div>
                    <label
                      htmlFor="sec2-name"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Section 2 Name
                    </label>
                    <input
                      id="sec2-name"
                      type="text"
                      value={sec2Name}
                      onChange={(e) => setSec2Name(e.target.value)}
                      placeholder={sectionPlaceholders.secondName}
                      className="ui-input"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec2-score"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Score
                    </label>
                    <input
                      id="sec2-score"
                      type="number"
                      step="any"
                      min="0"
                      value={sec2Score}
                      onChange={(e) => setSec2Score(e.target.value)}
                      placeholder="0"
                      className="ui-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sec2-max"
                      className="mb-1 block text-[11px] text-muted"
                    >
                      Max
                    </label>
                    <input
                      id="sec2-max"
                      type="number"
                      step="any"
                      min="1"
                      value={sec2Max}
                      onChange={(e) => setSec2Max(e.target.value)}
                      className="ui-input tabular-nums"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <label
                  htmlFor="test-notes"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Notes
                </label>
                <input
                  id="test-notes"
                  type="text"
                  value={testNotes}
                  onChange={(e) => setTestNotes(e.target.value)}
                  placeholder="Optional testing center, accommodations, or prep notes"
                  className="ui-input"
                />
              </div>

              <label
                htmlFor="test-include-transcript"
                className="inline-flex cursor-pointer items-center gap-2 pb-2 text-sm text-foreground"
              >
                <input
                  id="test-include-transcript"
                  type="checkbox"
                  checked={testIncludeOnTranscript}
                  onChange={(e) => setTestIncludeOnTranscript(e.target.checked)}
                  className="h-4 w-4 rounded border-border-strong"
                />
                <span>Include on transcript</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                className="ui-btn-secondary"
                onClick={() => {
                  resetTestForm();
                  setShowTestForm(false);
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending || !selectedStudentId}
                className="ui-btn-primary"
              >
                {isPending ? "Saving..." : "Save Test Score"}
              </button>
            </div>
          </form>
        ) : null}

        {tests.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              No standardized tests logged yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Click{" "}
              <span className="font-medium text-foreground">Log Test Score</span> to record SAT, PSAT, ACT, AP, or state exam results.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-5 py-2.5">Exam</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Score</th>
                  <th className="px-4 py-2.5">Percentile</th>
                  <th className="px-4 py-2.5">Transcript</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tests.map((test) => (
                  <tr
                    key={test.id}
                    className="transition-colors hover:bg-surface-muted/25"
                  >
                    <td className="px-5 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {test.label}
                        </span>
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                          {examTypeLabel(test.examType)}
                        </span>
                      </div>
                      {test.sections.length > 0 ? (
                        <p className="mt-1 text-xs text-muted">
                          {test.sections
                            .map((s) => `${s.name}: ${s.score}/${s.maxScore}`)
                            .join(" · ")}
                        </p>
                      ) : null}
                      {test.notes ? (
                        <p className="mt-0.5 text-xs text-muted">{test.notes}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-muted tabular-nums">
                      {formatShortDate(test.testDate)}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatScoreShort(test.compositeScore, test.maxScore)}
                      </span>
                      {test.targetScore != null ? (
                        <span className="block text-[11px] text-muted tabular-nums">
                          Target {test.targetScore}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-muted tabular-nums">
                      {test.percentile != null ? `${test.percentile}th` : "—"}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isPending}
                        aria-pressed={test.includeOnTranscript}
                        onClick={() =>
                          handleToggleTestTranscript(test.id, test.includeOnTranscript)
                        }
                        className={
                          test.includeOnTranscript
                            ? "rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success transition-opacity hover:opacity-80 disabled:opacity-50"
                            : "rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:text-foreground disabled:opacity-50"
                        }
                      >
                        {test.includeOnTranscript ? "On transcript" : "Hidden"}
                      </button>
                    </td>
                    <td className="px-5 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isPending}
                        aria-label={`Delete ${test.label}`}
                        onClick={() => handleDeleteTest(test.id, test.label)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
                      >
                        <TrashIcon />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* External, Co-op & Dual-Enrollment Credits Card */}
      <section className="ui-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              External, Co-op &amp; Dual-Enrollment Credits
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Transfer courses from co-ops, colleges, online academies, or state programs counted toward graduation.
            </p>
          </div>
          <button
            type="button"
            className="ui-btn-secondary self-start sm:self-auto"
            onClick={() => setShowCourseForm((prev) => !prev)}
            aria-expanded={showCourseForm}
          >
            <PlusIcon />
            <span>{showCourseForm ? "Close Form" : "Add Transfer Course"}</span>
          </button>
        </div>

        {showCourseForm ? (
          <form
            onSubmit={handleCreateCourse}
            className="space-y-4 border-b border-border bg-surface-muted/40 px-5 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="ext-course-title"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Course Title
                </label>
                <input
                  id="ext-course-title"
                  type="text"
                  required
                  value={courseTitle}
                  onChange={(e) => setCourseTitle(e.target.value)}
                  placeholder="e.g., English Composition I"
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="ext-provider"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Provider / School
                </label>
                <input
                  id="ext-provider"
                  type="text"
                  required
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="e.g., Community College or Co-op"
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="ext-record-type"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Type
                </label>
                <select
                  id="ext-record-type"
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="ui-input"
                >
                  {EXTERNAL_RECORD_TYPES.map((type) => (
                    <option key={type.key} value={type.key}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label
                  htmlFor="ext-subject"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Subject
                </label>
                <select
                  id="ext-subject"
                  value={subjectArea}
                  onChange={(e) => setSubjectArea(e.target.value)}
                  className="ui-input"
                >
                  {SUBJECT_AREAS.map((area) => (
                    <option key={area.key} value={area.key}>
                      {area.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ext-grade-level"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Grade Level
                </label>
                <select
                  id="ext-grade-level"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="ui-input"
                >
                  <option value="">Unspecified</option>
                  {GRADE_LEVEL_OPTIONS.map((g) => (
                    <option key={g} value={String(g)}>
                      {g}th Grade
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ext-credits"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Credits
                </label>
                <input
                  id="ext-credits"
                  type="number"
                  step="0.25"
                  min="0.25"
                  required
                  value={credits}
                  onChange={(e) => setCredits(e.target.value)}
                  className="ui-input tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="ext-honors"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Level
                </label>
                <select
                  id="ext-honors"
                  value={honorsLevel}
                  onChange={(e) => setHonorsLevel(e.target.value)}
                  className="ui-input"
                >
                  {HONORS_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {honorsLevelLabel(lvl)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ext-grade-display"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Grade Display
                </label>
                <input
                  id="ext-grade-display"
                  type="text"
                  required
                  value={gradeDisplay}
                  onChange={(e) => setGradeDisplay(e.target.value)}
                  placeholder="A, 95%, Pass"
                  className="ui-input"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
              <div>
                <label
                  htmlFor="ext-gpa-points"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  GPA Points (blank = P/F)
                </label>
                <input
                  id="ext-gpa-points"
                  type="number"
                  step="0.01"
                  min="0"
                  max="5"
                  value={gpaPoints}
                  onChange={(e) => setGpaPoints(e.target.value)}
                  placeholder="e.g., 4.0"
                  className="ui-input tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="ext-notes"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Notes
                </label>
                <input
                  id="ext-notes"
                  type="text"
                  value={courseNotes}
                  onChange={(e) => setCourseNotes(e.target.value)}
                  placeholder="Optional course code, syllabus link, or term notes"
                  className="ui-input"
                />
              </div>

              <label
                htmlFor="ext-include-transcript"
                className="inline-flex cursor-pointer items-center gap-2 pb-2 text-sm text-foreground"
              >
                <input
                  id="ext-include-transcript"
                  type="checkbox"
                  checked={courseIncludeOnTranscript}
                  onChange={(e) => setCourseIncludeOnTranscript(e.target.checked)}
                  className="h-4 w-4 rounded border-border-strong"
                />
                <span>Include on transcript</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                className="ui-btn-secondary"
                onClick={() => {
                  resetCourseForm();
                  setShowCourseForm(false);
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending || !selectedStudentId}
                className="ui-btn-primary"
              >
                {isPending ? "Saving..." : "Save Transfer Course"}
              </button>
            </div>
          </form>
        ) : null}

        {externalCourses.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              No external or co-op courses added yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Click <span className="font-medium text-foreground">Add Transfer Course</span> to track dual-enrollment, co-op, or online academy credits.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-5 py-2.5">Course</th>
                  <th className="px-4 py-2.5">Provider</th>
                  <th className="px-4 py-2.5">Level</th>
                  <th className="px-4 py-2.5">Credits</th>
                  <th className="px-4 py-2.5">Grade</th>
                  <th className="px-4 py-2.5">Transcript</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {externalCourses.map((course) => {
                  const honorsBadge = isHonorsLevel(course.honorsLevel)
                    ? honorsLevelShortLabel(course.honorsLevel)
                    : null;
                  return (
                    <tr
                      key={course.id}
                      className="transition-colors hover:bg-surface-muted/25"
                    >
                      <td className="px-5 py-3 align-top">
                        <div className="font-medium text-foreground">
                          {course.courseTitle}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <span>{subjectShortLabel(course.subjectArea)}</span>
                          {course.gradeLevel != null ? (
                            <span>· {course.gradeLevel}th</span>
                          ) : null}
                          <span>· {externalRecordTypeLabel(course.recordType)}</span>
                        </div>
                        {course.notes ? (
                          <p className="mt-0.5 text-xs text-muted">{course.notes}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 align-top text-muted">
                        {course.providerName}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        {honorsBadge ? (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                            {honorsBadge}
                          </span>
                        ) : (
                          <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted">
                            Standard
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap font-medium text-foreground tabular-nums">
                        {formatCredits(course.credits)}
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span className="font-semibold text-foreground">
                          {course.gradeDisplay}
                        </span>
                        <span className="block text-[11px] text-muted tabular-nums">
                          {course.gpaPoints != null
                            ? `${course.gpaPoints.toFixed(2)} GPA`
                            : "Pass / Fail"}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isPending}
                          aria-pressed={course.includeOnTranscript}
                          onClick={() =>
                            handleToggleCourseTranscript(
                              course.id,
                              course.includeOnTranscript,
                            )
                          }
                          className={
                            course.includeOnTranscript
                              ? "rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success transition-opacity hover:opacity-80 disabled:opacity-50"
                              : "rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:text-foreground disabled:opacity-50"
                          }
                        >
                          {course.includeOnTranscript ? "On transcript" : "Hidden"}
                        </button>
                      </td>
                      <td className="px-5 py-3 align-top text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label={`Delete ${course.courseTitle}`}
                          onClick={() =>
                            handleDeleteCourse(course.id, course.courseTitle)
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
                        >
                          <TrashIcon />
                          <span>Delete</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Co-op Teachers, Tutors & Evaluators Card */}
      <section className="ui-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Co-op Teachers, Tutors &amp; Evaluators
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Keep a directory of outside instructors and portfolio evaluators with their access scope and review status.
            </p>
          </div>
          <button
            type="button"
            className="ui-btn-secondary self-start sm:self-auto"
            onClick={() => setShowReviewerForm((prev) => !prev)}
            aria-expanded={showReviewerForm}
          >
            <PlusIcon />
            <span>{showReviewerForm ? "Close Form" : "Invite Co-op Teacher"}</span>
          </button>
        </div>

        {showReviewerForm ? (
          <form
            onSubmit={handleCreateReviewer}
            className="space-y-4 border-b border-border bg-surface-muted/40 px-5 py-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="rev-name"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Name
                </label>
                <input
                  id="rev-name"
                  type="text"
                  required
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="e.g., Mrs. Karen Miller"
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-email"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Email
                </label>
                <input
                  id="rev-email"
                  type="email"
                  value={reviewerEmail}
                  onChange={(e) => setReviewerEmail(e.target.value)}
                  placeholder="Optional email address"
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-role"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Role Type
                </label>
                <select
                  id="rev-role"
                  value={reviewerRoleType}
                  onChange={(e) => setReviewerRoleType(e.target.value)}
                  className="ui-input"
                >
                  {REVIEWER_ROLE_TYPES.map((role) => (
                    <option key={role.key} value={role.key}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="rev-access"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Access Level
                </label>
                <select
                  id="rev-access"
                  value={reviewerAccessLevel}
                  onChange={(e) => setReviewerAccessLevel(e.target.value)}
                  className="ui-input"
                >
                  <option value="can_grade">Can Grade</option>
                  <option value="read_only">Read-Only</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="rev-scope"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Course or Review Scope
                </label>
                <input
                  id="rev-scope"
                  type="text"
                  required
                  value={reviewerScope}
                  onChange={(e) => setReviewerScope(e.target.value)}
                  placeholder="e.g., Chemistry Lab or Annual Portfolio Review"
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-date"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Review Date
                </label>
                <input
                  id="rev-date"
                  type="date"
                  value={reviewerDate}
                  onChange={(e) => setReviewerDate(e.target.value)}
                  className="ui-input"
                />
              </div>

              <div>
                <label
                  htmlFor="rev-status"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  Status
                </label>
                <select
                  id="rev-status"
                  value={reviewerStatus}
                  onChange={(e) => setReviewerStatus(e.target.value)}
                  className="ui-input"
                >
                  {REVIEWER_STATUSES.map((status) => (
                    <option key={status.key} value={status.key}>
                      {status.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="rev-notes"
                className="mb-1 block text-xs font-medium text-muted"
              >
                Notes
              </label>
              <input
                id="rev-notes"
                type="text"
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="Optional grading arrangement or meeting details"
                className="ui-input"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                className="ui-btn-secondary"
                onClick={() => {
                  resetReviewerForm();
                  setShowReviewerForm(false);
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="ui-btn-primary"
              >
                {isPending ? "Saving..." : "Save Reviewer"}
              </button>
            </div>
          </form>
        ) : null}

        {reviewers.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-foreground">
              No external reviewers added yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Click <span className="font-medium text-foreground">Invite Co-op Teacher</span> to track tutors, co-op instructors, or portfolio evaluators.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-muted/30 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  <th className="px-5 py-2.5">Reviewer</th>
                  <th className="px-4 py-2.5">Role &amp; Access</th>
                  <th className="px-4 py-2.5">Scope</th>
                  <th className="px-4 py-2.5">Review Date</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reviewers.map((reviewer) => (
                  <tr
                    key={reviewer.id}
                    className="transition-colors hover:bg-surface-muted/25"
                  >
                    <td className="px-5 py-3 align-top">
                      <div className="font-medium text-foreground">
                        {reviewer.name}
                      </div>
                      {reviewer.email ? (
                        <a
                          href={`mailto:${reviewer.email}`}
                          className="mt-0.5 inline-block text-xs text-accent hover:underline"
                        >
                          {reviewer.email}
                        </a>
                      ) : (
                        <span className="mt-0.5 inline-block text-xs text-muted">
                          No email
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground">
                          {reviewerRoleLabel(reviewer.roleType)}
                        </span>
                        <span
                          className={
                            reviewer.accessLevel === "can_grade"
                              ? "rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent"
                              : "rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted"
                          }
                        >
                          {accessLevelLabel(reviewer.accessLevel)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="text-foreground">{reviewer.courseOrScope}</span>
                      {reviewer.notes ? (
                        <p className="mt-0.5 text-xs text-muted">{reviewer.notes}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap text-muted tabular-nums">
                      {formatShortDate(reviewer.reviewDate)}
                    </td>
                    <td className="px-4 py-3 align-top whitespace-nowrap">
                      <label htmlFor={`rev-status-${reviewer.id}`} className="sr-only">
                        Status for {reviewer.name}
                      </label>
                      <select
                        id={`rev-status-${reviewer.id}`}
                        disabled={isPending}
                        value={reviewer.status}
                        onChange={(e) =>
                          handleReviewerStatusChange(reviewer.id, e.target.value)
                        }
                        className={`rounded-full border border-transparent px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-85 disabled:opacity-50 ${reviewerStatusPillClass(reviewer.status)}`}
                      >
                        {REVIEWER_STATUSES.map((status) => (
                          <option key={status.key} value={status.key}>
                            {status.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3 align-top text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isPending}
                        aria-label={`Delete ${reviewer.name}`}
                        onClick={() =>
                          handleDeleteReviewer(reviewer.id, reviewer.name)
                        }
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
                      >
                        <TrashIcon />
                        <span>Delete</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
