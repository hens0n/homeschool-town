"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-md border border-border-strong px-3 py-1.5 text-sm font-medium hover:bg-surface-muted"
    >
      Print
    </button>
  );
}
