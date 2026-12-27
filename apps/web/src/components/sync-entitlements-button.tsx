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
    <section className="ui-card p-5 text-sm">
      <h2 className="text-base font-semibold tracking-tight text-foreground">
        Recent Purchases &amp; Entitlements
      </h2>
      <p className="mt-1 text-sm text-muted">
        Sync recently purchased courses and eTextbooks into your household
        account.
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-3">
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
          className="ui-btn-secondary h-8 px-3 text-xs"
        >
          {isPending
            ? "Loading purchases…"
            : "Load recent purchases into your account"}
        </button>
        {syncedAt ? (
          <span className="text-xs text-muted">
            Last synced {syncedAt.slice(0, 10)}
          </span>
        ) : null}
      </div>
      {message ? (
        <p
          role="status"
          className="mt-2.5 inline-flex rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-medium text-success"
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}
