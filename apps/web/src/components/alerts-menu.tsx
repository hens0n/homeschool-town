"use client";

import Link from "next/link";
import { useState } from "react";
import {
  emptyAlertsMessage,
  type AlertKind,
  type AppAlert,
} from "@/domain/alerts";

type AlertsMenuProps = {
  alerts: AppAlert[];
  alertsHref?: string;
};

function alertBadgeClass(kind: AlertKind): string {
  switch (kind) {
    case "LATE":
      return "inline-flex rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-danger";
    case "GRADED":
      return "inline-flex rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success";
    case "UPCOMING":
    case "RENEWAL":
    case "HELP":
      return "inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning";
    default:
      return "inline-flex rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent";
  }
}

export function AlertsMenu({ alerts, alertsHref = "/alerts" }: AlertsMenuProps) {
  const [open, setOpen] = useState(false);

  const handleEscape = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleEscape}
        className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-strong bg-surface px-2 text-[12px] font-medium text-foreground transition-colors hover:bg-surface-muted"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-3.5 w-3.5 text-muted"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        <span>Alerts</span>
        <span
          className={
            alerts.length > 0
              ? "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold tabular-nums text-accent-foreground"
              : "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-surface-muted px-1 text-[10.5px] font-semibold tabular-nums text-muted"
          }
        >
          {alerts.length}
        </span>
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 z-30"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-label="Alerts"
            className="absolute right-0 z-40 mt-2 w-80 rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-popover)]"
          >
          <div className="mb-2 flex items-center justify-between border-b border-border pb-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Notifications
            </p>
            <span className="text-[11px] font-medium text-muted">
              {alerts.length} open
            </span>
          </div>

          {alerts.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">
              {emptyAlertsMessage()}
            </p>
          ) : (
            <ul className="max-h-80 divide-y divide-border overflow-y-auto">
              {alerts.map((alert) => (
                <li
                  key={alert.id}
                  className="flex items-start justify-between gap-3 py-2.5 text-sm first:pt-1 last:pb-1"
                >
                  <div>
                    <span className={alertBadgeClass(alert.kind)}>
                      {alert.kind}
                    </span>
                    <p className="mt-1 text-[13px] leading-snug text-foreground">
                      {alert.panelMessage}
                    </p>
                  </div>
                  <Link
                    href={alert.viewHref}
                    onClick={() => setOpen(false)}
                    className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
                  >
                    View →
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-xs">
            <Link
              href={alertsHref}
              onClick={() => setOpen(false)}
              className="font-medium text-accent hover:underline"
            >
              See All
            </Link>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md px-2 py-1 font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Close
            </button>
          </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
