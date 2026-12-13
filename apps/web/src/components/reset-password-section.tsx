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
    <div className="mt-6">
      {!expanded ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={openForm}
            className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Reset Password
          </button>
          {statusMessage ? (
            <p className="text-sm text-green-700 dark:text-green-400">
              {statusMessage}
            </p>
          ) : null}
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          aria-label="Reset Password"
          className="max-w-sm space-y-3 rounded-lg border border-black/10 p-4 dark:border-white/15"
        >
          <h2 className="text-sm font-semibold">Reset Password</h2>
          <div>
            <label
              htmlFor="current-password"
              className="block text-sm font-medium"
            >
              Current Password
            </label>
            <input
              id="current-password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          <div>
            <label htmlFor="new-password" className="block text-sm font-medium">
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          <div>
            <label
              htmlFor="confirm-new-password"
              className="block text-sm font-medium"
            >
              Confirm New Password
            </label>
            <input
              id="confirm-new-password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
            />
          </div>
          {error ? (
            <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
          ) : null}
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="rounded-md bg-foreground px-3 py-1.5 text-sm font-medium text-background disabled:opacity-50"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
