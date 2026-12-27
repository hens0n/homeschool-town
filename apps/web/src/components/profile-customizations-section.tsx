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
    <section
      aria-labelledby="customizations-heading"
      className="ui-card p-5 sm:p-6"
    >
      <div className="mb-5">
        <h2
          id="customizations-heading"
          className="text-base font-semibold tracking-tight text-foreground"
        >
          Customizations
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Pick a reading size, color theme, and household assessment defaults.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-5 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pref-font-size"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Font Size
            </label>
            <select
              id="pref-font-size"
              value={fontSize}
              onChange={(e) =>
                setFontSize(e.target.value as UserSettingsDto["fontSize"])
              }
              className="ui-input mt-1.5"
            >
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="pref-color-theme"
              className="block text-xs font-semibold uppercase tracking-wider text-muted"
            >
              Color Theme
            </label>
            <select
              id="pref-color-theme"
              value={colorTheme}
              onChange={(e) =>
                setColorTheme(e.target.value as UserSettingsDto["colorTheme"])
              }
              className="ui-input mt-1.5"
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
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Theme Preview
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {THEME_OPTIONS.map((theme) => {
              const selected = colorTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setColorTheme(theme.id)}
                  aria-pressed={selected}
                  className={`flex flex-col gap-2 rounded-xl border p-2.5 text-left transition-all ${
                    selected
                      ? "border-accent bg-accent-soft/45 ring-2 ring-accent/35"
                      : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/45"
                  }`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {theme.label}
                    </span>
                    <span className="shrink-0 rounded-full bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium capitalize text-muted">
                      {theme.colorScheme}
                    </span>
                  </span>
                  <span
                    className="flex h-11 flex-col justify-between rounded-lg border border-black/10 p-2"
                    style={{ backgroundColor: theme.swatches.background }}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-8 rounded-full"
                        style={{ backgroundColor: theme.swatches.foreground }}
                      />
                      <span
                        className="ml-auto h-2 w-2 rounded-full"
                        style={{ backgroundColor: theme.swatches.accent }}
                      />
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 flex-1 rounded"
                        style={{ backgroundColor: theme.swatches.surface }}
                      />
                      <span
                        className="h-2.5 w-6 rounded"
                        style={{ backgroundColor: theme.swatches.accent }}
                      />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-muted/40 px-3.5 py-2.5 font-medium text-foreground">
          <input
            type="checkbox"
            checked={timeTracking}
            onChange={(e) => setTimeTracking(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span>Enable Time Tracking</span>
        </label>

        {isParent ? (
          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="text-sm font-semibold text-foreground">
              Assessment Password
            </h3>
            <div>
              <label
                htmlFor="assessment-password-mode"
                className="block text-xs font-semibold uppercase tracking-wider text-muted"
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
                className="ui-input mt-1.5"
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
                  className="block text-xs font-medium text-muted"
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
                    className="ui-input flex-1"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="ui-btn-secondary px-3 text-xs"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssessmentPassword("");
                      setClearAssessmentPassword(true);
                    }}
                    className="ui-btn-secondary px-3 text-xs"
                  >
                    Clear
                  </button>
                </div>
                {hasAssessmentPassword && !clearAssessmentPassword ? (
                  <p className="text-xs text-muted">
                    A shared assessment password is currently set.
                  </p>
                ) : clearAssessmentPassword ? (
                  <p className="text-xs text-muted">
                    Password will be cleared when you save.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <button
            type="submit"
            disabled={isPending}
            className="ui-btn-primary"
          >
            {isPending ? "Saving…" : "Save Customizations"}
          </button>
          {status ? (
            <span
              role="status"
              className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-medium text-success"
            >
              {status}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}
