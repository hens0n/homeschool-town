"use client";

import Link from "next/link";
import { useId, useState } from "react";
import type { NavMenuLinkItem } from "@/components/nav-more-menu";

type MobileNavMenuProps = {
  primaryItems: NavMenuLinkItem[];
  secondaryItems: NavMenuLinkItem[];
  activeKey: string;
  disabled?: boolean;
};

function MenuIcon({ open }: { open: boolean }) {
  return open ? (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  ) : (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

export function MobileNavMenu({
  primaryItems,
  secondaryItems,
  activeKey,
  disabled = false,
}: MobileNavMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  const handleEscape = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open) {
      setOpen(false);
    }
  };

  if (disabled) {
    return (
      <div className="lg:hidden">
        <span
          aria-disabled="true"
          title="Disabled during test mode"
          className="inline-flex h-8 w-8 cursor-not-allowed items-center justify-center rounded-lg border border-border bg-surface text-muted opacity-50"
        >
          <MenuIcon open={false} />
        </span>
      </div>
    );
  }

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Toggle navigation menu"
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleEscape}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-strong bg-surface text-foreground transition-colors hover:bg-surface-muted"
      >
        <MenuIcon open={open} />
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            onKeyDown={handleEscape}
            className="fixed inset-x-0 bottom-0 top-[53px] z-30 cursor-default bg-foreground/20 lg:hidden"
          />
          <nav
            id={panelId}
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-[53px] z-40 max-h-[calc(100dvh-53px)] overflow-y-auto border-b border-border bg-surface px-4 py-3 shadow-[var(--shadow-popover)] lg:hidden"
          >
            <ul className="grid grid-cols-2 gap-1.5">
              {primaryItems.map((item) => {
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
                          ? "flex items-center justify-between gap-2 rounded-lg bg-accent-soft px-3 py-2 text-[13px] font-medium text-accent transition-colors"
                          : "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium text-foreground transition-colors hover:bg-surface-muted"
                      }
                    >
                      <span className="truncate">{item.label}</span>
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

            {secondaryItems.length > 0 ? (
              <div className="mt-3 border-t border-border pt-3">
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  More
                </p>
                <ul className="flex flex-col gap-0.5">
                  {secondaryItems.map((item) => {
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
                              ? "flex items-start justify-between gap-2 rounded-lg bg-accent-soft px-3 py-2 text-accent transition-colors"
                              : "flex items-start justify-between gap-2 rounded-lg px-3 py-2 text-foreground transition-colors hover:bg-surface-muted"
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
              </div>
            ) : null}
          </nav>
        </>
      ) : null}
    </div>
  );
}
