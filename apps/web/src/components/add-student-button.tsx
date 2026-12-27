"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { MIN_PASSWORD_LENGTH } from "@/domain/password-reset";
import { addStudentAction } from "@/server/profile-actions";

export function AddStudentButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openDialog() {
    setName("");
    setEmail("");
    setPassword("");
    setError(null);
    setOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Name is required");
      return;
    }
    if (!email.trim()) {
      setError("Email is required");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await addStudentAction({
        name: name.trim(),
        email: email.trim(),
        password,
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
        className="ui-btn-primary h-8 px-3 text-xs"
      >
        Add Student
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Add Student"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-lg font-semibold tracking-tight">
              Add Student
            </h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="add-student-name"
                  className="block text-sm font-medium"
                >
                  Name
                </label>
                <input
                  id="add-student-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="add-student-email"
                  className="block text-sm font-medium"
                >
                  Email
                </label>
                <input
                  id="add-student-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              <div>
                <label
                  htmlFor="add-student-password"
                  className="block text-sm font-medium"
                >
                  Password
                </label>
                <input
                  id="add-student-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-md border border-black/15 bg-background px-3 py-1.5 text-sm dark:border-white/20"
                />
              </div>

              {error ? (
                <p className="text-sm text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="ui-btn-primary"
                >
                  Add student
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
