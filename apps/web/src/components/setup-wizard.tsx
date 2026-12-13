"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { UserSettingsDto } from "@/domain/settings";
import { THEME_OPTIONS } from "@/domain/themes";
import type { HouseholdStudent } from "@/server/profile";
import { finishWizardAction } from "@/server/wizard-actions";

export function SetupWizard({
  initialHouseholdName,
  initialSchoolYear,
  initialCompletedAt,
  students,
  initialSettings,
}: {
  initialHouseholdName: string;
  initialSchoolYear: string;
  initialCompletedAt: string | null;
  students: HouseholdStudent[];
  initialSettings: UserSettingsDto;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [householdName, setHouseholdName] = useState(initialHouseholdName);
  const [schoolYearLabel, setSchoolYearLabel] = useState(
    initialSchoolYear || "2026–2027",
  );
  const [fontSize, setFontSize] = useState(initialSettings.fontSize);
  const [colorTheme, setColorTheme] = useState(initialSettings.colorTheme);
  const [timeTracking, setTimeTracking] = useState(
    initialSettings.timeTracking,
  );
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await finishWizardAction({
        householdName,
        schoolYearLabel,
        fontSize,
        colorTheme,
        timeTracking,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    });
  }

  return (
    <div className="mt-6 max-w-2xl space-y-6">
      {initialCompletedAt ? (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          Setup completed on {initialCompletedAt.slice(0, 10)}. You can re-run
          the wizard anytime to update your defaults.
        </p>
      ) : null}

      <ol
        aria-label="Setup steps"
        className="flex items-center gap-3 text-xs font-medium"
      >
        {[
          { num: 1 as const, label: "1. Household" },
          { num: 2 as const, label: "2. Students" },
          { num: 3 as const, label: "3. Preferences" },
        ].map((item) => (
          <li
            key={item.num}
            aria-current={step === item.num ? "step" : undefined}
            className={
              step === item.num
                ? "rounded-full bg-foreground px-3 py-1 text-background"
                : "rounded-full border border-black/15 px-3 py-1 text-black/60 dark:border-white/20 dark:text-white/60"
            }
          >
            {item.label}
          </li>
        ))}
      </ol>

      <form
        onSubmit={handleFinish}
        className="rounded-lg border border-black/10 p-6 dark:border-white/15"
      >
        {step === 1 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Household &amp; School Year</h2>
            <div>
              <label
                htmlFor="wizard-household-name"
                className="block text-sm font-medium"
              >
                Household Name
              </label>
              <input
                id="wizard-household-name"
                type="text"
                required
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              />
            </div>
            <div>
              <label
                htmlFor="wizard-school-year"
                className="block text-sm font-medium"
              >
                School Year
              </label>
              <input
                id="wizard-school-year"
                type="text"
                value={schoolYearLabel}
                onChange={(e) => setSchoolYearLabel(e.target.value)}
                placeholder="e.g. 2026–2027"
                className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
              />
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Review Household Students</h2>
            {students.length === 0 ? (
              <p className="text-sm text-black/60 dark:text-white/60">
                No students added yet. You can add students from{" "}
                <Link
                  href="/profile"
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  Profile
                </Link>
                .
              </p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {students.map((s) => (
                  <li key={s.id}>{s.name}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Default Preferences</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="wizard-font-size"
                  className="block text-sm font-medium"
                >
                  Font Size
                </label>
                <select
                  id="wizard-font-size"
                  value={fontSize}
                  onChange={(e) =>
                    setFontSize(e.target.value as UserSettingsDto["fontSize"])
                  }
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="wizard-color-theme"
                  className="block text-sm font-medium"
                >
                  Color Theme
                </label>
                <select
                  id="wizard-color-theme"
                  value={colorTheme}
                  onChange={(e) =>
                    setColorTheme(
                      e.target.value as UserSettingsDto["colorTheme"],
                    )
                  }
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                >
                  {THEME_OPTIONS.map((theme) => (
                    <option key={theme.id} value={theme.id}>
                      {theme.label}
                    </option>
                  ))}
                  {!THEME_OPTIONS.some((theme) => theme.id === colorTheme) ? (
                    <option value={colorTheme}>{colorTheme}</option>
                  ) : null}
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={timeTracking}
                onChange={(e) => setTimeTracking(e.target.checked)}
              />
              Enable Time Tracking
            </label>
          </div>
        ) : null}

        {error ? (
          <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20"
            >
              Previous
            </button>
          ) : (
            <Link
              href="/dashboard"
              className="text-sm text-black/60 hover:underline dark:text-white/60"
            >
              Skip for now
            </Link>
          )}

          {step < 3 ? (
            <button
              key="wizard-next"
              type="button"
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background"
            >
              Next
            </button>
          ) : (
            <button
              key="wizard-finish"
              type="submit"
              disabled={isPending}
              className="rounded-md bg-foreground px-4 py-1.5 text-sm font-medium text-background disabled:opacity-50"
            >
              {isPending ? "Finishing…" : "Finish Setup"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
