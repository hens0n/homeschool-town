"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { syncEntitlementsAction } from "@/server/profile-actions";

export function SyncEntitlementsButton({
  initialSyncedAt,
}: {
  initialSyncedAt: string | null;
}) {
  const router = useRouter();
  const [syncedAt, setSyncedAt] = useState(initialSyncedAt);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <section className="mt-8 rounded-lg border border-black/10 p-5 text-sm dark:border-white/15">
      <h2 className="text-base font-semibold tracking-tight">
        Recent Purchases &amp; Entitlements
      </h2>
      <p className="mt-1 text-black/60 dark:text-white/60">
        Sync recently purchased courses and eTextbooks into your household
        account.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            setMessage(null);
            startTransition(async () => {
              const res = await syncEntitlementsAction();
              if (res.ok) {
                setSyncedAt(res.syncedAt);
                setMessage("Recent purchases synced.");
                router.refresh();
              } else {
                setMessage(res.error);
              }
            });
          }}
          className="rounded-md border border-black/15 px-3 py-1.5 text-sm font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
        >
          {isPending
            ? "Loading purchases…"
            : "Load recent purchases into your account"}
        </button>
        {syncedAt ? (
          <span className="text-xs text-black/50 dark:text-white/50">
            Last synced {syncedAt.slice(0, 10)}
          </span>
        ) : null}
      </div>
      {message ? (
        <p
          role="status"
          className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}
