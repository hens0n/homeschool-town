"use client";

import { useState, useTransition } from "react";
import { validatePasswordReset } from "@/domain/password-reset";
import { resetPasswordAction } from "@/server/profile-actions";

export function ResetPasswordSection() {
  const [expanded, setExpanded] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openForm() {
    setExpanded(true);
    setError(null);
    setStatusMessage(null);
  }

  function closeForm() {
    setExpanded(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validation = validatePasswordReset({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!validation.ok) {
      setError(validation.error);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await resetPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      closeForm();
      setStatusMessage("Password updated.");
    });
  }

  return (
    <div className="mt-5 border-t border-border pt-4">
      {!expanded ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openForm}
            className="ui-btn-secondary h-8 px-3 text-xs"
          >
            Reset Password
          </button>
          {statusMessage ? (
            <p className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success">
              {statusMessage}
            </p>
          ) : null}
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          aria-label="Reset Password"
          className="space-y-3 rounded-lg border border-border bg-surface-muted/40 p-4"
        >
          <h2 className="text-sm font-semibold text-foreground">
            Reset Password
          </h2>
          <div>
            <label
              htmlFor="current-password"
              className="block text-xs font-medium text-muted"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="ui-input mt-1"
            />
          </div>
          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-medium text-muted"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="ui-input mt-1"
            />
          </div>
          <div>
            <label
              htmlFor="confirm-new-password"
              className="block text-xs font-medium text-muted"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="ui-input mt-1"
            />
          </div>
          {error ? (
            <p className="rounded-md bg-danger-soft px-2.5 py-1.5 text-xs text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="ui-btn-primary h-8 px-3 text-xs"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="ui-btn-secondary h-8 px-3 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
