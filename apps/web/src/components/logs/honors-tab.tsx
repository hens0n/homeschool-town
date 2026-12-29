"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  ACTIVITY_GRADE_LEVELS,
  HONOR_LEVELS,
  honorLevelLabel,
  type HonorLevel,
} from "@/domain/transcript-activities";
import type { StudentHonorDto } from "@/server/logs";
import {
  addStudentHonorAction,
  deleteStudentHonorAction,
  toggleHonorTranscriptAction,
  updateStudentHonorAction,
} from "@/server/logs-actions";

type Props = {
  role: "parent" | "student";
  todayISO: string;
  students: Array<{ id: string; name: string }>;
  defaultStudentId: string;
  honors: StudentHonorDto[];
  onError: (msg: string | null) => void;
};

export function HonorsTab({
  role,
  todayISO,
  students,
  defaultStudentId,
  honors,
  onError,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [title, setTitle] = useState("");
  const [organization, setOrganization] = useState("");
  const [level, setLevel] = useState<HonorLevel>("local");
  const [awardDate, setAwardDate] = useState(todayISO);
  const [gradeLevel, setGradeLevel] = useState("9");
  const [notes, setNotes] = useState("");
  const [includeOnTranscript, setIncludeOnTranscript] = useState(true);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setOrganization("");
    setLevel("local");
    setAwardDate(todayISO);
    setGradeLevel("9");
    setNotes("");
    setIncludeOnTranscript(true);
    onError(null);
  }

  function startEdit(item: StudentHonorDto) {
    onError(null);
    setEditingId(item.id);
    setStudentId(item.studentUserId);
    setTitle(item.title);
    setOrganization(item.organization ?? "");
    setLevel(item.level);
    setAwardDate(item.awardDate ?? "");
    setGradeLevel(item.gradeLevel != null ? String(item.gradeLevel) : "");
    setNotes(item.notes ?? "");
    setIncludeOnTranscript(item.includeOnTranscript);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onError(null);
    const parsedGrade = gradeLevel ? Number.parseInt(gradeLevel, 10) : null;

    startTransition(async () => {
      const res = editingId
        ? await updateStudentHonorAction({
            id: editingId,
            title,
            organization: organization || null,
            level,
            awardDate: awardDate || null,
            gradeLevel: parsedGrade,
            notes: notes || null,
            includeOnTranscript: role === "parent" ? includeOnTranscript : undefined,
          })
        : await addStudentHonorAction({
            studentUserId: role === "parent" ? studentId : undefined,
            title,
            organization: organization || null,
            level,
            awardDate: awardDate || null,
            gradeLevel: parsedGrade,
            notes: notes || null,
            includeOnTranscript: role === "parent" ? includeOnTranscript : undefined,
          });
      if (!res.ok) {
        onError(res.error);
        return;
      }
      resetForm();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="ui-card space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">
            {editingId ? "Edit Honor / Award" : "Add Honor or Award"}
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-muted hover:text-foreground"
            >
              Cancel Edit
            </button>
          ) : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {role === "parent" && !editingId ? (
            <select
              aria-label="Student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="ui-input"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : null}
          <input
            type="text"
            required
            placeholder="Title (e.g., National Merit Scholar, Eagle Scout)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="ui-input"
          />
          <input
            type="text"
            placeholder="Issuing Organization (e.g., College Board)"
            value={organization}
            onChange={(e) => setOrganization(e.target.value)}
            className="ui-input"
          />
          <select
            aria-label="Recognition Level"
            value={level}
            onChange={(e) => setLevel(e.target.value as HonorLevel)}
            className="ui-input"
          >
            {HONOR_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {honorLevelLabel(lvl)}
              </option>
            ))}
          </select>
          <select
            aria-label="Grade Level"
            value={gradeLevel}
            onChange={(e) => setGradeLevel(e.target.value)}
            className="ui-input"
          >
            <option value="">No specific grade</option>
            {ACTIVITY_GRADE_LEVELS.map((g) => (
              <option key={g} value={String(g)}>
                {g}th Grade
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Award date"
            value={awardDate}
            onChange={(e) => setAwardDate(e.target.value)}
            className="ui-input"
          />
        </div>
        <input
          type="text"
          placeholder="Optional details or criteria..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="ui-input w-full"
        />
        <div className="flex flex-wrap items-center gap-4">
          {role === "parent" ? (
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={includeOnTranscript}
                onChange={(e) => setIncludeOnTranscript(e.target.checked)}
              />
              Include on official transcript
            </label>
          ) : null}
          <button
            type="submit"
            disabled={isPending}
            className="ui-btn-primary ml-auto h-9 px-4 text-sm font-medium disabled:opacity-50"
          >
            {editingId ? "Save Changes" : "Add Award"}
          </button>
        </div>
      </form>

      <div className="ui-card divide-y divide-border">
        {honors.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">
            No honors or awards recorded yet.
          </p>
        ) : (
          honors.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{item.title}</span>
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent">
                    {honorLevelLabel(item.level)}
                  </span>
                  {!item.includeOnTranscript ? (
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] font-medium text-muted">
                      Hidden from transcript
                    </span>
                  ) : null}
                </div>
                <div className="mt-0.5 text-xs text-muted">
                  {[
                    item.studentName,
                    item.organization,
                    item.gradeLevel != null ? `${item.gradeLevel}th Grade` : null,
                    item.awardDate,
                    item.notes,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                {role === "parent" ? (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await toggleHonorTranscriptAction(
                          item.id,
                          !item.includeOnTranscript,
                        );
                        router.refresh();
                      });
                    }}
                    className="rounded-md border border-border-strong px-2 py-1 font-medium text-muted hover:bg-surface-muted hover:text-foreground"
                  >
                    {item.includeOnTranscript ? "Hide" : "Show on Transcript"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => startEdit(item)}
                  className="font-medium text-accent hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    startTransition(async () => {
                      await deleteStudentHonorAction(item.id);
                      router.refresh();
                    });
                  }}
                  className="text-danger hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
