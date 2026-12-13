"use client";

import Link from "next/link";
import { useState } from "react";
import { emptyAlertsMessage, type ParentAlert } from "@/domain/alerts";

type AlertsMenuProps = {
  alerts: ParentAlert[];
};

export function AlertsMenu({ alerts }: AlertsMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 rounded-md border border-black/15 px-2.5 py-1 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
      >
        <span>Alerts</span>
        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 py-0.5 text-xs font-semibold text-white">
          {alerts.length}
        </span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Alerts"
          className="absolute right-0 z-20 mt-2 w-80 rounded-lg border border-black/15 bg-background p-4 shadow-lg dark:border-white/15"
        >
          {alerts.length === 0 ? (
            <p className="text-sm text-black/60 dark:text-white/60">
              {emptyAlertsMessage()}
            </p>
          ) : (
            <ul className="divide-y divide-black/10 dark:divide-white/10">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-sm"
                >
                  <div>
                    <span className="block text-xs font-semibold tracking-wide text-black/50 dark:text-white/50">
                      {alert.kind}
                    </span>
                    <p className="mt-0.5">{alert.panelMessage}</p>
                  </div>
                  <Link
                    href={alert.viewHref}
                    onClick={() => setOpen(false)}
                    className="shrink-0 font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    View →
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-black/10 pt-3 text-sm dark:border-white/10">
            <Link
              href="/alerts"
              onClick={() => setOpen(false)}
              className="font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              See All
            </Link>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-black/60 hover:text-foreground dark:text-white/60"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
