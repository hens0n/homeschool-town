import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-8 text-center text-foreground">
      <div className="max-w-md space-y-4 rounded-lg border border-border p-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          You are offline
        </h1>
        <p className="text-sm text-muted">
          Homeschool Town requires an internet connection to sync lessons,
          assessments, and gradebook updates. Check your connection and try
          again.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link
            href="/dashboard"
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            Try Again
          </Link>
          <Link
            href="/status"
            className="rounded-md border border-border-strong px-4 py-2 text-sm font-medium hover:bg-surface-muted"
          >
            System Status
          </Link>
        </div>
      </div>
    </div>
  );
}
