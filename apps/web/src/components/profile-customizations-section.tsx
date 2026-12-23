"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { UserSettingsDto } from "@/domain/settings";
import { THEME_OPTIONS } from "@/domain/themes";
import { updateProfileCustomizationsAction } from "@/server/profile-actions";

export function ProfileCustomizationsSection({
  initialSettings,
  isParent,
}: {
  initialSettings: UserSettingsDto;
  isParent: boolean;
}) {
  const router = useRouter();
  const [fontSize, setFontSize] = useState(initialSettings.fontSize);
  const [colorTheme, setColorTheme] = useState(initialSettings.colorTheme);
  const [timeTracking, setTimeTracking] = useState(
    initialSettings.timeTracking,
  );
  const [assessmentPasswordMode, setAssessmentPasswordMode] = useState(
    initialSettings.assessmentPasswordMode,
  );
  const [assessmentPassword, setAssessmentPassword] = useState("");
  const [hasAssessmentPassword, setHasAssessmentPassword] = useState(
    initialSettings.hasAssessmentPassword,
  );
  const [clearAssessmentPassword, setClearAssessmentPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    const trimmedPassword = assessmentPassword.trim();
    startTransition(async () => {
      const result = await updateProfileCustomizationsAction({
        fontSize,
        colorTheme,
        timeTracking,
        ...(isParent
          ? {
              assessmentPasswordMode,
              ...(clearAssessmentPassword
                ? { clearAssessmentPassword: true }
                : trimmedPassword.length > 0
                  ? { assessmentPassword: trimmedPassword }
                  : {}),
            }
          : {}),
      });
      if (result.ok) {
        if (clearAssessmentPassword) {
          setHasAssessmentPassword(false);
          setClearAssessmentPassword(false);
        } else if (trimmedPassword.length > 0) {
          setHasAssessmentPassword(true);
        }
        setAssessmentPassword("");
        setStatus("Customizations saved.");
        router.refresh();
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

        <div>
          <p className="text-xs font-medium text-black/60 dark:text-white/60">
            Theme Preview
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEME_OPTIONS.map((theme) => {
              const selected = colorTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setColorTheme(theme.id)}
                  aria-pressed={selected}
                  className={`flex flex-col gap-1.5 rounded-md border p-2 text-left transition ${
                    selected
                      ? "border-foreground ring-1 ring-foreground"
                      : "border-black/15 hover:border-black/35 dark:border-white/15 dark:hover:border-white/35"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium">{theme.label}</span>
                    <span className="text-[10px] capitalize text-black/50 dark:text-white/50">
                      {theme.colorScheme}
                    </span>
                  </span>
                  <span
                    className="flex items-center gap-1 rounded px-1.5 py-1"
                    style={{ backgroundColor: theme.swatches.background }}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.swatches.surface }}
                    />
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: theme.swatches.foreground }}
                    />
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: theme.swatches.accent }}
                    />
                  </span>
                </button>
              );
            })}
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
                    onChange={(e) => {
                      setAssessmentPassword(e.target.value);
                      if (e.target.value.length > 0) {
                        setClearAssessmentPassword(false);
                      }
                    }}
                    placeholder={
                      hasAssessmentPassword && !clearAssessmentPassword
                        ? "Enter new password (leave blank to keep current)"
                        : "Enter password"
                    }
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
                    onClick={() => {
                      setAssessmentPassword("");
                      setClearAssessmentPassword(true);
                    }}
                    className="rounded-md border border-black/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
                  >
                    Clear
                  </button>
                </div>
                {hasAssessmentPassword && !clearAssessmentPassword ? (
                  <p className="text-xs text-black/60 dark:text-white/60">
                    A shared assessment password is currently set.
                  </p>
                ) : clearAssessmentPassword ? (
                  <p className="text-xs text-black/60 dark:text-white/60">
                    Password will be cleared when you save.
                  </p>
                ) : null}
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
