"use client";

import { useState, useTransition } from "react";
import {
  generateOrRotateCalendarFeedAction,
  revokeCalendarFeedAction,
} from "@/server/calendar-feed-actions";

type Props = {
  initialToken: string | null;
  exportHref: string;
};

export function CalendarExportButton({ initialToken, exportHref }: Props) {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(initialToken);
  const [status, setStatus] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function buildFeedUrl(tok: string): string {
    if (typeof window === "undefined") return `/calendar/feed/${tok}`;
    return `${window.location.origin}/calendar/feed/${tok}`;
  }

  function handleGenerate() {
    setStatus(null);
    startTransition(async () => {
      const res = await generateOrRotateCalendarFeedAction();
      setToken(res.token);
      setStatus("Subscription link ready.");
    });
  }

  function handleRevoke() {
    setStatus(null);
    startTransition(async () => {
      await revokeCalendarFeedAction();
      setToken(null);
      setStatus("Subscription link revoked.");
    });
  }

  async function handleCopy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(buildFeedUrl(token));
      setStatus("Copied feed URL to clipboard.");
    } catch {
      setStatus("Could not copy automatically — select the URL below.");
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => {
          setStatus(null);
          setOpen((prev) => !prev);
        }}
        className="ui-btn-secondary h-8 px-3 text-xs font-medium"
      >
        Export / Sync
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Calendar Export and Subscription"
          className="absolute right-0 z-40 mt-2 w-80 space-y-3 rounded-xl border border-border bg-surface p-4 text-xs shadow-[var(--shadow-popover)]"
        >
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="font-semibold text-foreground">
              Calendar Export &amp; Feed
            </h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-1.5 py-0.5 text-muted hover:bg-surface-muted hover:text-foreground"
            >
              Close
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-muted">
              Download a one-time <code>.ics</code> snapshot for Apple, Google,
              or Outlook Calendar.
            </p>
            <a
              href={exportHref}
              className="ui-btn-primary inline-flex w-full items-center justify-center py-1.5 text-xs font-medium"
            >
              Download .ics File
            </a>
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <p className="font-medium text-foreground">
              Read-only Subscription Feed
            </p>
            {token ? (
              <>
                <input
                  type="text"
                  readOnly
                  aria-label="Calendar subscription URL"
                  value={`/calendar/feed/${token}`}
                  onFocus={(e) => e.currentTarget.select()}
                  className="ui-input w-full py-1 font-mono text-[11px]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="ui-btn-secondary flex-1 py-1 text-xs"
                  >
                    Copy URL
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleGenerate}
                    className="ui-btn-secondary py-1 px-2.5 text-xs disabled:opacity-50"
                  >
                    Rotate
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={handleRevoke}
                    className="rounded-md border border-danger/30 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger-soft disabled:opacity-50"
                  >
                    Revoke
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-muted">
                  Create a private URL to subscribe from Google or Apple
                  Calendar.
                </p>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleGenerate}
                  className="ui-btn-secondary w-full py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  {isPending ? "Creating…" : "Create Subscription Link"}
                </button>
              </>
            )}
          </div>

          {status ? (
            <p role="status" className="text-[11px] font-medium text-accent">
              {status}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
