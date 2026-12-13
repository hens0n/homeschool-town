"use client";

import { useState, useTransition } from "react";
import type { UserSettingsDto } from "@/domain/settings";
import { updateProfileCustomizationsAction } from "@/server/profile-actions";

export function ProfileCustomizationsSection({
  initialSettings,
  isParent,
}: {
  initialSettings: UserSettingsDto;
  isParent: boolean;
}) {
  const [fontSize, setFontSize] = useState(initialSettings.fontSize);
  const [colorTheme, setColorTheme] = useState(initialSettings.colorTheme);
  const [timeTracking, setTimeTracking] = useState(
    initialSettings.timeTracking,
  );
  const [assessmentPasswordMode, setAssessmentPasswordMode] = useState(
    initialSettings.assessmentPasswordMode,
  );
  const [assessmentPassword, setAssessmentPassword] = useState(
    initialSettings.assessmentPassword,
  );
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const result = await updateProfileCustomizationsAction({
        fontSize,
        colorTheme,
        timeTracking,
        ...(isParent
          ? { assessmentPasswordMode, assessmentPassword }
          : {}),
      });
      if (result.ok) {
        setStatus("Customizations saved.");
      } else {
        setStatus(result.error);
      }
    });
  }

  return (
    <section aria-labelledby="customizations-heading" className="mt-10">
      <h2
        id="customizations-heading"
        className="text-lg font-semibold tracking-tight"
      >
        Customizations
      </h2>
      <form
        onSubmit={handleSave}
        className="mt-4 max-w-lg space-y-4 rounded-lg border border-black/10 p-4 text-sm dark:border-white/15"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-font-size" className="block font-medium">
              Font Size
            </label>
            <select
              id="pref-font-size"
              value={fontSize}
              onChange={(e) =>
                setFontSize(e.target.value as UserSettingsDto["fontSize"])
              }
              className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </div>
          <div>
            <label htmlFor="pref-color-theme" className="block font-medium">
              Color Theme
            </label>
            <select
              id="pref-color-theme"
              value={colorTheme}
              onChange={(e) =>
                setColorTheme(e.target.value as UserSettingsDto["colorTheme"])
              }
              className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
            >
              <option value="default">Default Theme</option>
              <option value="blue">Blue Theme</option>
              <option value="yellow">Yellow Theme</option>
              <option value="green">Green Theme</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={timeTracking}
            onChange={(e) => setTimeTracking(e.target.checked)}
          />
          <span>Enable Time Tracking</span>
        </label>

        {isParent ? (
          <div className="space-y-3 border-t border-black/10 pt-4 dark:border-white/10">
            <h3 className="font-medium">Assessment Password</h3>
            <div>
              <label
                htmlFor="assessment-password-mode"
                className="block text-xs font-medium text-black/60 dark:text-white/60"
              >
                Password Mode
              </label>
              <select
                id="assessment-password-mode"
                value={assessmentPasswordMode}
                onChange={(e) =>
                  setAssessmentPasswordMode(
                    e.target
                      .value as UserSettingsDto["assessmentPasswordMode"],
                  )
                }
                className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
              >
                <option value="none">No Assessment Password</option>
                <option value="same">Same Password for All Students</option>
                <option value="per_student">
                  Different Passwords by Student
                </option>
              </select>
            </div>
            {assessmentPasswordMode === "same" ? (
              <div className="space-y-2">
                <label
                  htmlFor="shared-assessment-password"
                  className="block text-xs font-medium text-black/60 dark:text-white/60"
                >
                  Shared Assessment Password
                </label>
                <div className="flex gap-2">
                  <input
                    id="shared-assessment-password"
                    type={showPassword ? "text" : "password"}
                    value={assessmentPassword}
                    onChange={(e) => setAssessmentPassword(e.target.value)}
                    placeholder="Enter password"
                    className="flex-1 rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssessmentPassword("")}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-50"
          >
            {isPending ? "Saving…" : "Save Customizations"}
          </button>
          {status ? (
            <span
              role="status"
              className="text-xs text-black/70 dark:text-white/70"
            >
              {status}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
