import { formatISODate, parseISODate } from "@/domain/calendar";

export const EXTRACURRICULAR_CATEGORIES = [
  "volunteer",
  "club",
  "sport",
  "arts",
  "work",
  "other",
] as const;
export type ExtracurricularCategory =
  (typeof EXTRACURRICULAR_CATEGORIES)[number];

export function isExtracurricularCategory(
  value: string,
): value is ExtracurricularCategory {
  return (EXTRACURRICULAR_CATEGORIES as readonly string[]).includes(value);
}

export function extracurricularCategoryLabel(
  category: ExtracurricularCategory,
): string {
  switch (category) {
    case "volunteer":
      return "Volunteer / Service";
    case "club":
      return "Club";
    case "sport":
      return "Sports";
    case "arts":
      return "Music / Arts";
    case "work":
      return "Work / Internship";
    case "other":
      return "Other";
  }
}

export function summarizeReadingLogs(
  logs: ReadonlyArray<{ pages: number; minutesRead: number }>,
): { totalBooks: number; totalPages: number; totalHours: number } {
  let totalPages = 0;
  let totalMinutes = 0;
  for (const log of logs) {
    totalPages += Math.max(0, log.pages);
    totalMinutes += Math.max(0, log.minutesRead);
  }
  return {
    totalBooks: logs.length,
    totalPages,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
  };
}

export function summarizeActivityHours(
  logs: ReadonlyArray<{ category: string; hours: number }>,
): { totalHours: number; volunteerHours: number } {
  let totalHours = 0;
  let volunteerHours = 0;
  for (const log of logs) {
    const hrs = Number.isFinite(log.hours) && log.hours > 0 ? log.hours : 0;
    totalHours += hrs;
    if (log.category === "volunteer") {
      volunteerHours += hrs;
    }
  }
  return {
    totalHours: Math.round(totalHours * 100) / 100,
    volunteerHours: Math.round(volunteerHours * 100) / 100,
  };
}

export const ROUTINE_CATEGORIES = [
  "chore",
  "habit",
  "reading",
  "school",
  "other",
] as const;
export type RoutineCategory = (typeof ROUTINE_CATEGORIES)[number];

export const ROUTINE_RECURRENCES = ["daily", "weekdays", "once"] as const;
export type RoutineRecurrence = (typeof ROUTINE_RECURRENCES)[number];

export function routineTaskAppliesOnDate(
  task: { recurrence: string; dueDate: string | null; isActive: boolean },
  isoDate: string,
): boolean {
  if (!task.isActive) return false;
  if (task.recurrence === "daily") return true;
  if (task.recurrence === "weekdays") {
    const day = parseISODate(isoDate).getUTCDay();
    return day >= 1 && day <= 5;
  }
  if (task.recurrence === "once") {
    return task.dueDate === isoDate;
  }
  return task.dueDate == null || task.dueDate === formatISODate(parseISODate(isoDate));
}

export const PORTFOLIO_CATEGORIES = [
  "essay",
  "worksheet",
  "project",
  "lab",
  "art",
  "assessment",
  "other",
] as const;
export type PortfolioCategory = (typeof PORTFOLIO_CATEGORIES)[number];

export const MAX_PORTFOLIO_UPLOAD_BYTES = 750_000;

export function isAllowedPortfolioMime(mime: string): boolean {
  return (
    mime === "application/pdf" ||
    mime === "image/png" ||
    mime === "image/jpeg" ||
    mime === "image/webp" ||
    mime === "text/plain"
  );
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export const BUDGET_CATEGORIES = [
  "curriculum",
  "books",
  "coop_fee",
  "subscription",
  "supplies",
  "testing",
  "other",
] as const;
export type BudgetCategory = (typeof BUDGET_CATEGORIES)[number];

export const BUDGET_STATUSES = ["planned", "purchased", "reimbursed"] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

export function formatCurrencyCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(safe / 100);
}

export function summarizeBudgetItems(
  items: ReadonlyArray<{
    category: string;
    amountCents: number;
    status: string;
  }>,
): {
  totalPlannedCents: number;
  totalSpentCents: number;
  totalReimbursedCents: number;
  netSpentCents: number;
  byCategory: Array<{ category: string; amountCents: number }>;
} {
  let totalPlannedCents = 0;
  let totalSpentCents = 0;
  let totalReimbursedCents = 0;
  const map = new Map<string, number>();

  for (const item of items) {
    const amt = Math.max(0, Math.round(item.amountCents));
    if (item.status === "planned") {
      totalPlannedCents += amt;
    } else if (item.status === "reimbursed") {
      totalReimbursedCents += amt;
    } else {
      totalSpentCents += amt;
      map.set(item.category, (map.get(item.category) ?? 0) + amt);
    }
  }

  const byCategory = [...map.entries()]
    .map(([category, amountCents]) => ({ category, amountCents }))
    .sort((a, b) => b.amountCents - a.amountCents);

  return {
    totalPlannedCents,
    totalSpentCents,
    totalReimbursedCents,
    netSpentCents: Math.max(0, totalSpentCents),
    byCategory,
  };
}

export function budgetCategoryLabel(category: string): string {
  switch (category) {
    case "curriculum":
      return "Curriculum";
    case "books":
      return "Books";
    case "coop_fee":
      return "Co-op Fee";
    case "subscription":
      return "Subscription";
    case "supplies":
      return "Supplies";
    case "testing":
      return "Testing";
    default:
      return "Other";
  }
}

export function findUpcomingRenewals<
  T extends { renewalDate: string | null },
>(items: ReadonlyArray<T>, todayISO: string, windowDays = 60): T[] {
  const start = parseISODate(todayISO);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + windowDays);
  const endISO = formatISODate(end);
  return items
    .filter(
      (i) =>
        i.renewalDate != null &&
        i.renewalDate >= todayISO &&
        i.renewalDate <= endISO,
    )
    .sort((a, b) => a.renewalDate!.localeCompare(b.renewalDate!));
}
