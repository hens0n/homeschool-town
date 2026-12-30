"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  filterQuickActions,
  groupSearchResults,
  MIN_SEARCH_QUERY_LENGTH,
  normalizeSearchQuery,
  type SearchApiResponse,
  type SearchEntityKind,
  type SearchResultItem,
} from "@/domain/search";

type CommandSearchProps = {
  userRole: "parent" | "student";
  disabled?: boolean;
  compact?: boolean;
};

const SEARCH_DEBOUNCE_MS = 160;
const getShortcutSnapshot = () => false;
const getShortcutServerSnapshot = () => false;

function isSearchResultItem(value: unknown): value is SearchResultItem {
  if (typeof value !== "object" || value === null) return false;
  return (
    "id" in value &&
    typeof value.id === "string" &&
    "kind" in value &&
    typeof value.kind === "string" &&
    "title" in value &&
    typeof value.title === "string" &&
    "subtitle" in value &&
    typeof value.subtitle === "string" &&
    "href" in value &&
    typeof value.href === "string" &&
    "badge" in value &&
    typeof value.badge === "string"
  );
}

function isSearchApiResponse(value: unknown): value is SearchApiResponse {
  if (typeof value !== "object" || value === null) return false;
  return (
    "results" in value &&
    Array.isArray(value.results) &&
    value.results.every(isSearchResultItem) &&
    "totalCount" in value &&
    typeof value.totalCount === "number" &&
    "query" in value &&
    typeof value.query === "string"
  );
}

function toneClassForKind(kind: SearchEntityKind): string {
  switch (kind) {
    case "course":
    case "action":
      return "bg-accent-soft text-accent";
    case "lesson":
    case "assignment":
      return "bg-success-soft text-success";
    case "reading":
    case "portfolio":
    case "budget":
      return "bg-warning-soft text-warning";
    case "note":
    case "student":
      return "bg-surface-muted text-muted";
  }
}

function SearchGlyph({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function KindIcon({ kind }: { kind: SearchEntityKind }) {
  const iconClass = "h-3.5 w-3.5";
  switch (kind) {
    case "course":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        </svg>
      );
    case "lesson":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
      );
    case "assignment":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case "note":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8" />
          <path d="M8 17h5" />
        </svg>
      );
    case "reading":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
          <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
    case "portfolio":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        </svg>
      );
    case "budget":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <line x1="12" y1="2" x2="12" y2="22" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      );
    case "student":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      );
    case "action":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={iconClass}
        >
          <path d="M5 12h14" />
          <path d="m12 5 7 7-7 7" />
        </svg>
      );
  }
}

export function CommandSearch({
  userRole,
  disabled = false,
  compact = false,
}: CommandSearchProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [apiResults, setApiResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const isOpenRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionElementsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const debounceTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const cancelPendingRequest = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortControllerRef.current !== null) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const resetSearchState = useCallback(() => {
    cancelPendingRequest();
    setQuery("");
    setApiResults([]);
    setLoading(false);
    setErrorMessage(null);
    setActiveIndex(0);
  }, [cancelPendingRequest]);

  const openModal = useCallback(() => {
    if (disabled) return;
    resetSearchState();
    isOpenRef.current = true;
    setIsOpen(true);
  }, [disabled, resetSearchState]);

  const closeModal = useCallback(
    (restoreFocus = true) => {
      resetSearchState();
      isOpenRef.current = false;
      setIsOpen(false);
      if (restoreFocus) {
        triggerRef.current?.focus();
      }
    },
    [resetSearchState],
  );

  const subscribeShortcut = useCallback(() => {
    if (disabled) {
      return () => {
        cancelPendingRequest();
      };
    }

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      if (
        (event.metaKey || event.ctrlKey) &&
        !event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        const nextOpen = !isOpenRef.current;
        resetSearchState();
        isOpenRef.current = nextOpen;
        setIsOpen(nextOpen);
        if (!nextOpen) {
          triggerRef.current?.focus();
        }
        return;
      }

      if (event.key === "Escape" && isOpenRef.current) {
        event.preventDefault();
        closeModal(true);
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      cancelPendingRequest();
    };
  }, [cancelPendingRequest, closeModal, disabled, resetSearchState]);

  useSyncExternalStore(
    subscribeShortcut,
    getShortcutSnapshot,
    getShortcutServerSnapshot,
  );

  const handleInputRef = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (node) {
      node.focus();
    }
  }, []);

  const runSearch = useCallback(async (normalizedQuery: string) => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const params = new URLSearchParams({ q: normalizedQuery });
    if (typeof window !== "undefined") {
      const currentStudent = new URLSearchParams(window.location.search).get(
        "student",
      );
      if (currentStudent) {
        params.set("student", currentStudent);
      }
    }

    try {
      const response = await fetch(`/api/search?${params.toString()}`, {
        signal: controller.signal,
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error(`Search failed with status ${response.status}`);
      }

      const payload: unknown = await response.json();
      if (controller.signal.aborted) return;

      if (isSearchApiResponse(payload)) {
        setApiResults(payload.results);
      } else {
        setApiResults([]);
      }
      setErrorMessage(null);
      setLoading(false);
    } catch (error) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      ) {
        return;
      }
      setApiResults([]);
      setErrorMessage("Unable to search right now. Please try again.");
      setLoading(false);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  }, []);

  const handleQueryChange = useCallback(
    (nextValue: string) => {
      setQuery(nextValue);
      setActiveIndex(0);
      cancelPendingRequest();

      const normalized = normalizeSearchQuery(nextValue);
      if (normalized.length < MIN_SEARCH_QUERY_LENGTH) {
        setApiResults([]);
        setLoading(false);
        setErrorMessage(null);
        return;
      }

      setLoading(true);
      setErrorMessage(null);
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void runSearch(normalized);
      }, SEARCH_DEBOUNCE_MS);
    },
    [cancelPendingRequest, runSearch],
  );

  const normalizedQuery = normalizeSearchQuery(query);
  const groups = useMemo(() => {
    const quickActions = filterQuickActions(userRole, query);
    const seenIds = new Set<string>();
    const combined: SearchResultItem[] = [];

    for (const action of quickActions) {
      if (!seenIds.has(action.id)) {
        seenIds.add(action.id);
        combined.push(action);
      }
    }

    if (normalizedQuery.length >= MIN_SEARCH_QUERY_LENGTH) {
      for (const item of apiResults) {
        if (!seenIds.has(item.id)) {
          seenIds.add(item.id);
          combined.push(item);
        }
      }
    }

    return groupSearchResults(combined);
  }, [apiResults, normalizedQuery.length, query, userRole]);

  const flatItems = useMemo(
    () => groups.flatMap((group) => group.items),
    [groups],
  );

  const itemIndexById = useMemo(() => {
    const map = new Map<string, number>();
    flatItems.forEach((item, index) => {
      map.set(item.id, index);
    });
    return map;
  }, [flatItems]);

  const safeActiveIndex =
    flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : -1;
  const activeItem = safeActiveIndex >= 0 ? flatItems[safeActiveIndex] : null;

  const navigateToItem = useCallback(
    (item: SearchResultItem) => {
      closeModal(false);
      router.push(item.href);
    },
    [closeModal, router],
  );

  const scrollOptionIntoView = useCallback((id: string) => {
    optionElementsRef.current.get(id)?.scrollIntoView({ block: "nearest" });
  }, []);

  const handleNavigationKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal(true);
        return;
      }

      if (event.key === "ArrowDown") {
        if (flatItems.length === 0) return;
        event.preventDefault();
        const nextIndex = (safeActiveIndex + 1) % flatItems.length;
        setActiveIndex(nextIndex);
        const nextItem = flatItems[nextIndex];
        if (nextItem) scrollOptionIntoView(nextItem.id);
        return;
      }

      if (event.key === "ArrowUp") {
        if (flatItems.length === 0) return;
        event.preventDefault();
        const prevIndex =
          safeActiveIndex <= 0 ? flatItems.length - 1 : safeActiveIndex - 1;
        setActiveIndex(prevIndex);
        const prevItem = flatItems[prevIndex];
        if (prevItem) scrollOptionIntoView(prevItem.id);
        return;
      }

      if (
        event.key === "Enter" &&
        event.currentTarget === inputRef.current &&
        activeItem
      ) {
        event.preventDefault();
        navigateToItem(activeItem);
      }
    },
    [
      activeItem,
      closeModal,
      flatItems,
      navigateToItem,
      safeActiveIndex,
      scrollOptionIntoView,
    ],
  );

  const handleClearQuery = useCallback(() => {
    handleQueryChange("");
    inputRef.current?.focus();
  }, [handleQueryChange]);

  const modalVisible = isOpen && !disabled;

  const footerCountLabel = loading
    ? "Searching…"
    : normalizedQuery.length === 0
      ? "Quick actions"
      : `${flatItems.length} ${flatItems.length === 1 ? "result" : "results"}`;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={openModal}
        aria-label={compact ? "Search" : "Open global search"}
        aria-haspopup="dialog"
        aria-expanded={modalVisible}
        title={disabled ? "Search unavailable in test mode" : "Search (⌘K)"}
        className={
          compact
            ? "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-surface-muted/70 text-[12px] text-muted transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface-muted/70"
            : "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-strong bg-surface-muted/70 text-[12px] text-muted transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-surface-muted/70 sm:w-auto sm:justify-start sm:gap-2 sm:px-2.5"
        }
      >
        <SearchGlyph className="h-3.5 w-3.5 shrink-0" />
        {compact ? null : (
          <>
            <span className="hidden truncate sm:inline xl:hidden">Search…</span>
            <span className="hidden truncate xl:inline">Search everything…</span>
            <kbd className="hidden rounded border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted sm:inline-flex">
              ⌘K
            </kbd>
          </>
        )}
      </button>

      {modalVisible ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh] sm:pt-[14vh]">
          <button
            type="button"
            aria-label="Close search"
            onClick={() => closeModal(true)}
            className="fixed inset-0 cursor-default bg-foreground/20 backdrop-blur-[2px]"
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Global search"
            className="relative z-10 w-full max-w-[600px] overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-[var(--shadow-popover)]"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
              {loading ? (
                <span
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-border-strong border-t-accent"
                />
              ) : (
                <SearchGlyph className="h-4 w-4 shrink-0 text-muted" />
              )}

              <input
                ref={handleInputRef}
                type="text"
                role="combobox"
                aria-expanded={true}
                aria-controls="command-search-listbox"
                aria-autocomplete="list"
                aria-label="Search courses, lessons, notes, reading logs, and actions"
                aria-activedescendant={
                  activeItem ? `command-search-option-${activeItem.id}` : undefined
                }
                value={query}
                onChange={(event) => handleQueryChange(event.target.value)}
                onKeyDown={handleNavigationKeyDown}
                placeholder="Search courses, lessons, notes, reading logs, actions…"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-[14px] text-foreground placeholder:text-muted focus:outline-none"
              />

              {query.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearQuery}
                  aria-label="Clear search"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="h-3.5 w-3.5"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              ) : null}

              <kbd className="inline-flex shrink-0 items-center rounded border border-border-strong bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted">
                ESC
              </kbd>
            </div>

            <div
              id="command-search-listbox"
              role="listbox"
              aria-label="Search results"
              className="max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain p-2"
            >
              {errorMessage ? (
                <div className="mb-2 rounded-lg bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
                  {errorMessage}
                </div>
              ) : null}

              {loading && flatItems.length === 0 ? (
                <div className="flex items-center justify-center gap-2 px-4 py-10 text-[13px] text-muted">
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-border-strong border-t-accent"
                  />
                  <span>Searching…</span>
                </div>
              ) : flatItems.length === 0 ? (
                <div className="px-4 py-10 text-center">
                  <p className="text-[13.5px] font-medium text-foreground">
                    No matches for &ldquo;{normalizedQuery || query}&rdquo;
                  </p>
                  <p className="mt-1 text-[12px] text-muted">
                    Try searching by course name, lesson title, note, book, or
                    quick action.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {groups.map((group) => (
                    <div
                      key={group.key}
                      role="group"
                      aria-labelledby={`command-search-group-${group.key}`}
                    >
                      <div
                        id={`command-search-group-${group.key}`}
                        className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted"
                      >
                        {group.label}
                      </div>
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const itemIndex = itemIndexById.get(item.id) ?? -1;
                          const isActive = itemIndex === safeActiveIndex;
                          return (
                            <button
                              key={item.id}
                              ref={(node) => {
                                if (node) {
                                  optionElementsRef.current.set(item.id, node);
                                } else {
                                  optionElementsRef.current.delete(item.id);
                                }
                              }}
                              type="button"
                              role="option"
                              id={`command-search-option-${item.id}`}
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(itemIndex)}
                              onKeyDown={handleNavigationKeyDown}
                              onClick={() => navigateToItem(item)}
                              className={
                                isActive
                                  ? "flex w-full items-center gap-3 rounded-xl bg-accent-soft/70 px-2.5 py-2 text-left transition-colors"
                                  : "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-surface-muted"
                              }
                            >
                              <span
                                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${toneClassForKind(item.kind)}`}
                              >
                                <KindIcon kind={item.kind} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-medium text-foreground">
                                  {item.title}
                                </span>
                                <span className="block truncate text-[11.5px] text-muted">
                                  {item.subtitle}
                                </span>
                              </span>
                              <span
                                className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${toneClassForKind(item.kind)}`}
                              >
                                {item.badge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-muted/50 px-4 py-2 text-[11px] text-muted">
              <span className="truncate">↑↓ Navigate · ↵ Open · Esc Close</span>
              <span className="shrink-0 font-medium tabular-nums" aria-live="polite">
                {footerCountLabel}
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
