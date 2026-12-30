"use client";

import Link from "next/link";
import { useId, useState } from "react";

export type NavMenuLinkItem = {
  key: string;
  href: string;
  label: string;
  description?: string;
  badge?: number | null;
};

type NavMoreMenuProps = {
  items: NavMenuLinkItem[];
  activeKey: string;
  label?: string;
  disabled?: boolean;
};

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function NavMoreMenu({
  items,
  activeKey,
  label = "More",
  disabled = false,
}: NavMoreMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const hasActiveItem = items.some((item) => item.key === activeKey);

  const handleEscape = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
    }
  };

  if (disabled) {
    return (
      <span
        aria-disabled="true"
        title="Disabled during test mode"
        className={
          hasActiveItem
            ? "inline-flex cursor-not-allowed items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-accent opacity-50"
            : "inline-flex cursor-not-allowed items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted opacity-50"
        }
      >
        <span>{label}</span>
        <ChevronDown open={false} />
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleEscape}
        className={
          hasActiveItem
            ? "inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-accent transition-colors"
            : open
              ? "inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-foreground transition-colors"
              : "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
        }
      >
        <span>{label}</span>
        <ChevronDown open={open} />
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            onKeyDown={handleEscape}
            className="fixed inset-0 z-30 cursor-default"
          />
          <nav
            id={panelId}
            aria-label={`${label} navigation`}
            className="absolute left-0 z-40 mt-2 w-64 rounded-xl border border-border bg-surface p-1.5 shadow-[var(--shadow-popover)]"
          >
            <ul className="flex flex-col gap-0.5">
              {items.map((item) => {
                const isActive = item.key === activeKey;
                const showBadge = item.badge != null && item.badge > 0;
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      onKeyDown={handleEscape}
                      className={
                        isActive
                          ? "flex items-start justify-between gap-2 rounded-lg bg-accent-soft px-2.5 py-2 text-accent transition-colors"
                          : "flex items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-foreground transition-colors hover:bg-surface-muted"
                      }
                    >
                      <span className="min-w-0">
                        <span className="block text-[13px] font-medium leading-tight">
                          {item.label}
                        </span>
                        {item.description ? (
                          <span className="mt-0.5 block text-[12px] leading-snug text-muted">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      {showBadge ? (
                        <span className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold tabular-nums text-accent-foreground">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </>
      ) : null}
    </div>
  );
}
