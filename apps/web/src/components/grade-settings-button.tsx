"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { COURSE_GRADE_SCALES } from "@/domain/course-options";
import {
  GRADE_DISPLAY_OPTIONS,
  validateGradeSettings,
  type CourseGradeSettings,
  type GradeDisplayMode,
} from "@/domain/gradebook";
import { saveCourseGradeSettingsAction } from "@/server/gradebook-actions";

type GradeSettingsButtonProps = {
  courseId: string;
  initialSettings: CourseGradeSettings;
};

type CategoryDraft = {
  id: number;
  name: string;
  weight: string;
};

function toDrafts(settings: CourseGradeSettings): CategoryDraft[] {
  return settings.weightCategories.map((cat, index) => ({
    id: index + 1,
    name: cat.name,
    weight: String(cat.weight),
  }));
}

export function GradeSettingsButton({
  courseId,
  initialSettings,
}: GradeSettingsButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [credits, setCredits] = useState(String(initialSettings.credits));
  const [gradeScale, setGradeScale] = useState<"10-point" | "7-point">(
    initialSettings.gradeScale === "7-point" ? "7-point" : "10-point",
  );
  const [gradeDisplay, setGradeDisplay] = useState<GradeDisplayMode>(
    initialSettings.gradeDisplay,
  );
  const [useGradeWeights, setUseGradeWeights] = useState(
    initialSettings.useGradeWeights,
  );
  const [categories, setCategories] = useState<CategoryDraft[]>(() =>
    toDrafts(initialSettings),
  );
  const [nextId, setNextId] = useState(
    initialSettings.weightCategories.length + 1,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setCredits(String(initialSettings.credits));
    setGradeScale(
      initialSettings.gradeScale === "7-point" ? "7-point" : "10-point",
    );
    setGradeDisplay(initialSettings.gradeDisplay);
    setUseGradeWeights(initialSettings.useGradeWeights);
    const drafts = toDrafts(initialSettings);
    setCategories(drafts);
    setNextId(drafts.length + 1);
    setError(null);
    setOpen(true);
  }

  function updateCategory(
    id: number,
    field: "name" | "weight",
    value: string,
  ) {
    setCategories((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  }

  function addCategory() {
    setCategories((prev) => [...prev, { id: nextId, name: "", weight: "0" }]);
    setNextId((prev) => prev + 1);
  }

  function removeCategory(id: number) {
    setCategories((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev,
    );
  }

  const totalWeight = categories.reduce((sum, item) => {
    const n = Number(item.weight);
    return sum + (Number.isFinite(n) ? n : 0);
  }, 0);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      credits: Number(credits),
      gradeScale,
      gradeDisplay,
      useGradeWeights,
      weightCategories: categories.map((item) => ({
        name: item.name,
        weight: Number(item.weight),
      })),
    };
    const validation = validateGradeSettings(payload);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await saveCourseGradeSettingsAction({
        courseId,
        ...payload,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
      >
        Grade Settings
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Grade Settings"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-black/15 bg-background p-6 shadow-lg dark:border-white/20">
            <h2 className="text-lg font-semibold tracking-tight">
              Grade Settings
            </h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="grade-settings-scale"
                    className="block text-sm font-medium"
                  >
                    Grade Scale
                  </label>
                  <select
                    id="grade-settings-scale"
                    value={gradeScale}
                    onChange={(e) =>
                      setGradeScale(e.target.value as "10-point" | "7-point")
                    }
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  >
                    {COURSE_GRADE_SCALES.map((scale) => (
                      <option key={scale.value} value={scale.value}>
                        {scale.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="grade-settings-credits"
                    className="block text-sm font-medium"
                  >
                    Credits
                  </label>
                  <input
                    id="grade-settings-credits"
                    type="number"
                    step="0.5"
                    min="0.5"
                    required
                    value={credits}
                    onChange={(e) => setCredits(e.target.value)}
                    className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="grade-settings-display"
                  className="block text-sm font-medium"
                >
                  Grade Display
                </label>
                <select
                  id="grade-settings-display"
                  value={gradeDisplay}
                  onChange={(e) =>
                    setGradeDisplay(e.target.value as GradeDisplayMode)
                  }
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  {GRADE_DISPLAY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  id="grade-settings-use-weights"
                  type="checkbox"
                  checked={useGradeWeights}
                  onChange={(e) => setUseGradeWeights(e.target.checked)}
                  className="h-4 w-4 rounded border-black/25 dark:border-white/30"
                />
                <span>Use Grade Weights</span>
              </label>

              {useGradeWeights ? (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-[1fr_7.5rem_auto] items-center gap-2 text-xs font-medium text-black/70 dark:text-white/70">
                    <span>Weight Category</span>
                    <span>Weight Value</span>
                    <span
                      className={
                        Math.round(totalWeight) === 100
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-red-600 dark:text-red-400"
                      }
                    >
                      {Math.round(totalWeight)}%
                    </span>
                  </div>

                  {categories.map((cat, index) => (
                    <div
                      key={cat.id}
                      className="grid grid-cols-[1fr_7.5rem_auto] items-center gap-2"
                    >
                      <input
                        type="text"
                        required
                        aria-label={`Weight Category ${index + 1}`}
                        placeholder="Category name"
                        value={cat.name}
                        onChange={(e) =>
                          updateCategory(cat.id, "name", e.target.value)
                        }
                        className="w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          required
                          aria-label={`Weight Value for ${cat.name.trim() || `Category ${index + 1}`}`}
                          value={cat.weight}
                          onChange={(e) =>
                            updateCategory(cat.id, "weight", e.target.value)
                          }
                          className="w-full rounded-md border border-black/15 bg-background px-2.5 py-1.5 text-sm dark:border-white/20"
                        />
                        <span className="text-sm text-black/60 dark:text-white/60">
                          %
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCategory(cat.id)}
                        disabled={categories.length <= 1}
                        aria-label={`Remove ${cat.name.trim() || `Category ${index + 1}`}`}
                        className="rounded px-1.5 py-1 text-xs text-black/50 hover:bg-black/5 hover:text-foreground disabled:opacity-30 dark:text-white/50 dark:hover:bg-white/10"
                      >
                        ✕
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addCategory}
                    className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    + Add Category
                  </button>
                </div>
              ) : null}

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
