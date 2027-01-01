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
    <ul className="ui-card mt-6 divide-y divide-border overflow-hidden">
      {alerts.map((alert) => (
        <li
          key={alert.id}
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-muted">
              {alert.kind}
            </span>
            <h2 className="mt-0.5 text-sm font-medium text-foreground">
              {alert.pageMessage}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={alert.viewHref}
              className="rounded-md px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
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
              className="ui-btn-secondary h-7 px-3 text-xs"
            >
              Mark as Read
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
