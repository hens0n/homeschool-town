"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { AppAlert } from "@/domain/alerts";
import { dismissAlertAction } from "@/server/alerts-actions";

export function AlertsList({ alerts }: { alerts: AppAlert[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <ul className="mt-6 divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/10">
      {alerts.map((alert) => (
        <li
          key={alert.id}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div>
            <span className="block text-xs font-semibold tracking-wide text-black/50 dark:text-white/50">
              {alert.kind}
            </span>
            <h2 className="mt-0.5 text-sm font-medium">{alert.pageMessage}</h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={alert.viewHref}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-accent hover:underline"
            >
              View
            </Link>
            <button
              type="button"
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  await dismissAlertAction(alert.id);
                  router.refresh();
                });
              }}
              className="rounded-md border border-black/15 px-3 py-1 text-xs font-medium hover:bg-black/5 disabled:opacity-50 dark:border-white/20 dark:hover:bg-white/10"
            >
              Mark as Read
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
