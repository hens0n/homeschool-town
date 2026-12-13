"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GradebookTakingsTable } from "@/components/gradebook-takings-table";
import {
  canInlineEditGradebookRow,
  collectGradebookInlineUpdates,
  filterGradebookByTitle,
  type GradeWeightCategory,
} from "@/domain/gradebook";
import type { GradebookTakingRow } from "@/server/gradebook";
import {
  saveGradebookInlineGradesAction,
  updateAssignmentWeightCategoryAction,
} from "@/server/gradebook-actions";

export function GradebookTakingSearch({
  rows,
  readOnly = false,
  courseId,
  gradeScale = "10-point",
  weightCategories,
}: {
  rows: GradebookTakingRow[];
  readOnly?: boolean;
  courseId?: string;
  gradeScale?: string;
  weightCategories?: GradeWeightCategory[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const visible = filterGradebookByTitle(rows, query);
  const canInlineEdit =
    !readOnly &&
    courseId != null &&
    rows.some((row) => canInlineEditGradebookRow(row));
  const pendingUpdates = canInlineEdit
    ? collectGradebookInlineUpdates(rows, drafts)
    : [];

  function handleDraftChange(takingId: string, value: string) {
    setError(null);
    setDrafts((prev) => ({ ...prev, [takingId]: value }));
  }

  function handleSave() {
    if (!courseId || pendingUpdates.length === 0) return;
    setError(null);
    startTransition(async () => {
      try {
        await saveGradebookInlineGradesAction({
          courseId,
          updates: pendingUpdates,
        });
        setDrafts({});
        router.refresh();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not save grades",
        );
      }
    });
  }

  function handleCategoryChange(assignmentId: string, weightCategory: string) {
    if (!courseId) return;
    setError(null);
    startTransition(async () => {
      const result = await updateAssignmentWeightCategoryAction({
        courseId,
        assignmentId,
        weightCategory,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="block text-sm">
          <span className="mb-1 block text-black/60 dark:text-white/60">
            Search
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full max-w-sm rounded-md border border-black/15 px-3 py-1.5 dark:border-white/20 dark:bg-transparent"
          />
        </label>
        {canInlineEdit ? (
          <button
            type="button"
            disabled={isPending || pendingUpdates.length === 0}
            onClick={handleSave}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
          >
            Save
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
      <div className="mt-4">
        <GradebookTakingsTable
          rows={visible}
          readOnly={readOnly}
          gradeScale={gradeScale}
          weightCategories={weightCategories}
          onCategoryChange={
            !readOnly && courseId && weightCategories
              ? handleCategoryChange
              : undefined
          }
          inlineDrafts={canInlineEdit ? drafts : undefined}
          onInlineDraftChange={canInlineEdit ? handleDraftChange : undefined}
        />
      </div>
    </div>
  );
}
