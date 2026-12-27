"use client";

import { loginAction, registerParentAction } from "@/server/auth-actions";
import { useActionState, useState, useTransition } from "react";

export function LoginForm() {
  const [error, formAction, pending] = useActionState(loginAction, null);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  const [signupOpen, setSignupOpen] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signupError, setSignupError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleForgotSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = forgotEmail.trim();
    if (!trimmed) return;
    setForgotNotice(
      `If an account exists for ${trimmed}, password reset instructions have been sent.`,
    );
  }

  function handleSignupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSignupError(null);
    startTransition(async () => {
      const result = await registerParentAction({
        firstName,
        lastName,
        email: signupEmail,
        password: signupPassword,
        confirmPassword,
      });
      if (result && !result.ok) {
        setSignupError(result.error);
      }
    });
  }

  return (
    <>
      <form action={formAction} className="flex w-full flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium text-foreground">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="ui-input h-10"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="password"
            className="text-sm font-medium text-foreground"
          >
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            className="ui-input h-10"
          />
        </div>
        {error ? (
          <p
            className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="ui-btn-primary mt-1 h-10 w-full text-sm font-medium"
        >
          {pending ? "Signing in…" : "Log in"}
        </button>

        <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setForgotEmail("");
              setForgotNotice(null);
              setForgotOpen(true);
            }}
            className="font-medium text-accent hover:underline"
          >
            Forgot Password
          </button>
          <button
            type="button"
            onClick={() => {
              setFirstName("");
              setLastName("");
              setSignupEmail("");
              setSignupPassword("");
              setConfirmPassword("");
              setSignupError(null);
              setSignupOpen(true);
            }}
            className="font-medium text-accent hover:underline"
          >
            Create Account
          </button>
        </div>
      </form>

      {forgotOpen ? (
        <div
          role="dialog"
          aria-label="Login Help"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-lg font-semibold tracking-tight">Login Help</h2>
            <p className="mt-1 text-sm text-muted">
              Enter your email address to request a password reset.
            </p>
            <form onSubmit={handleForgotSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-medium"
                >
                  Email
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="ui-input mt-1.5"
                />
              </div>
              {forgotNotice ? (
                <p className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success">
                  {forgotNotice}
                </p>
              ) : null}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setForgotOpen(false)}
                  className="ui-btn-secondary"
                >
                  Close
                </button>
                <button type="submit" className="ui-btn-primary">
                  Send Reset Email
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {signupOpen ? (
        <div
          role="dialog"
          aria-label="Create Account"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-popover)]">
            <h2 className="text-lg font-semibold tracking-tight">
              Create Account
            </h2>
            <p className="mt-1 text-sm text-muted">
              Set up a parent account for your household.
            </p>
            <form onSubmit={handleSignupSubmit} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="signup-first"
                    className="block text-sm font-medium"
                  >
                    First Name
                  </label>
                  <input
                    id="signup-first"
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="ui-input mt-1.5"
                  />
                </div>
                <div>
                  <label
                    htmlFor="signup-last"
                    className="block text-sm font-medium"
                  >
                    Last Name
                  </label>
                  <input
                    id="signup-last"
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="ui-input mt-1.5"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-sm font-medium"
                >
                  Email
                </label>
                <input
                  id="signup-email"
                  type="email"
                  required
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  className="ui-input mt-1.5"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-sm font-medium"
                >
                  Password
                </label>
                <input
                  id="signup-password"
                  type="password"
                  required
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  className="ui-input mt-1.5"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-confirm"
                  className="block text-sm font-medium"
                >
                  Confirm Password
                </label>
                <input
                  id="signup-confirm"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="ui-input mt-1.5"
                />
              </div>

              {signupError ? (
                <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
                  {signupError}
                </p>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSignupOpen(false)}
                  className="ui-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="ui-btn-primary"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
