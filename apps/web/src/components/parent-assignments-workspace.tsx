"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AssignmentsTable } from "@/components/assignments-table";
import type { ParentTakingListItem } from "@/server/assignments";
import {
  clearDoneItemsAction,
  getAnswerKeyAction,
  saveInlineGradesAction,
  type AnswerKeyDto,
} from "@/server/assignments-actions";

type ParentAssignmentsWorkspaceProps = {
  rows: ParentTakingListItem[];
  showChrome: boolean;
};

export function ParentAssignmentsWorkspace({
  rows,
  showChrome,
}: ParentAssignmentsWorkspaceProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draftPoints, setDraftPoints] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [answerKey, setAnswerKey] = useState<AnswerKeyDto | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClearDone() {
    setMessage(null);
    startTransition(async () => {
      const res = await clearDoneItemsAction();
      setMessage(
        res.clearedCount > 0
          ? `Cleared ${res.clearedCount} done ${res.clearedCount === 1 ? "item" : "items"}.`
          : "No done items to clear.",
      );
      router.refresh();
    });
  }

  function handleOpenKey(takingId: string) {
    startTransition(async () => {
      const dto = await getAnswerKeyAction(takingId);
      if (dto) {
        setAnswerKey(dto);
      }
    });
  }

  function startEditing() {
    setEditing(true);
    setDraftPoints({});
    setMessage(null);
  }

  function cancelEditing() {
    setEditing(false);
    setDraftPoints({});
    setMessage(null);
  }

  function handleSave() {
    if (!editing) {
      setMessage(null);
      return;
    }

    const updates: Array<{ takingId: string; pointsEarned: number }> = [];
    for (const [takingId, raw] of Object.entries(draftPoints)) {
      const trimmed = raw.trim();
      if (trimmed === "") continue;
      const num = Number(trimmed);
      if (Number.isFinite(num) && num >= 0) {
        updates.push({ takingId, pointsEarned: num });
      }
    }

    if (updates.length === 0) {
      setEditing(false);
      setMessage(null);
      return;
    }

    startTransition(async () => {
      await saveInlineGradesAction(updates);
      setEditing(false);
      setDraftPoints({});
      setMessage("Grades saved.");
      router.refresh();
    });
  }

  return (
    <>
      {showChrome ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isPending}
            onClick={handleSave}
            className="ui-btn-primary h-8 px-3 text-xs"
          >
            Save
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={handleClearDone}
            className="ui-btn-secondary h-8 px-3 text-xs"
          >
            Clear Done Items
          </button>
          {editing ? (
            <button
              type="button"
              onClick={cancelEditing}
              className="ui-btn-secondary h-8 px-3 text-xs"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={startEditing}
              className="ui-btn-secondary h-8 px-3 text-xs"
            >
              Edit Grades
            </button>
          )}
          {message ? (
            <span
              className="ml-1 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted"
              role="status"
            >
              {message}
            </span>
          ) : null}
        </div>
      ) : null}
      <div className="mt-5">
        <AssignmentsTable
          rows={rows}
          editing={showChrome && editing}
          draftPoints={draftPoints}
          onChangePoints={(takingId, value) =>
            setDraftPoints((prev) => ({ ...prev, [takingId]: value }))
          }
          onOpenKey={handleOpenKey}
        />
      </div>

      {answerKey ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Answer Key — ${answerKey.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-lg font-semibold tracking-tight">
              Answer Key — {answerKey.title}
            </h2>
            {answerKey.items.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-border-strong px-4 py-6 text-center text-sm text-muted">
                No answer key questions are attached to this assignment.
              </p>
            ) : (
              <ol className="mt-4 max-h-80 space-y-2.5 overflow-y-auto text-sm">
                {answerKey.items.map((item, idx) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-border bg-surface-muted/40 p-3.5"
                  >
                    <p className="font-medium text-foreground">
                      Q{idx + 1}. {item.prompt}{" "}
                      <span className="font-normal text-muted">
                        ({item.pointsPossible} pts)
                      </span>
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-success">
                      Correct Answer: {item.correctAnswer}
                    </p>
                  </li>
                ))}
              </ol>
            )}
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setAnswerKey(null)}
                className="ui-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
