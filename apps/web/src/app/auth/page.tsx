import Link from "next/link";
import { LoginForm } from "./login-form";

export default function AuthPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 15%, var(--accent-soft), transparent 42%), radial-gradient(circle at 80% 85%, var(--accent-soft), transparent 40%)",
        }}
      />
      <div className="relative z-10 flex w-full max-w-[400px] flex-col gap-5">
        <div className="flex flex-col items-center text-center">
          <span
            aria-hidden="true"
            className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-md"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path d="M9.5 21v-6a2.5 2.5 0 0 1 5 0v6" />
            </svg>
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
            Homeschool Town
          </h1>
          <p className="mt-1 text-sm text-muted">
            Sign in to your household workspace
          </p>
        </div>

        <div className="ui-card p-6 sm:p-7">
          <LoginForm />
        </div>

        <p className="text-center text-xs text-muted">
          <Link href="/status" className="hover:text-foreground hover:underline">
            System Status
          </Link>
        </p>
      </div>
    </div>
  );
}
