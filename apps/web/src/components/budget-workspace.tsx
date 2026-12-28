"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  BUDGET_CATEGORIES,
  BUDGET_STATUSES,
  budgetCategoryLabel,
  formatCurrencyCents,
  type BudgetCategory,
  type BudgetStatus,
} from "@/domain/records";
import {
  createBudgetItemAction,
  deleteBudgetItemAction,
} from "@/server/budget-actions";

type Props = {
  todayISO: string;
  courses: Array<{ id: string; title: string }>;
  schoolYears: Array<{ id: string; name: string }>;
  items: Array<{
    id: string;
    title: string;
    vendor: string | null;
    category: string;
    amountCents: number;
    purchasedDate: string | null;
    renewalDate: string | null;
    status: string;
    courseTitle: string | null;
    schoolYearName: string | null;
    notes: string | null;
  }>;
  summary: {
    totalPlannedCents: number;
    totalSpentCents: number;
    totalReimbursedCents: number;
    netSpentCents: number;
    byCategory: Array<{ category: string; amountCents: number }>;
  };
  upcomingRenewals: Array<{
    id: string;
    title: string;
    source: "Budget" | "Course License";
    renewalDate: string | null;
  }>;
};

export function BudgetWorkspace({
  todayISO,
  courses,
  schoolYears,
  items,
  summary,
  upcomingRenewals,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState("");
  const [vendor, setVendor] = useState("");
  const [category, setCategory] = useState<BudgetCategory>("curriculum");
  const [amount, setAmount] = useState("49.99");
  const [purchasedDate, setPurchasedDate] = useState(todayISO);
  const [renewalDate, setRenewalDate] = useState("");
  const [status, setStatus] = useState<BudgetStatus>("purchased");
  const [courseId, setCourseId] = useState("");
  const [schoolYearId, setSchoolYearId] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const amountDollars = Number.parseFloat(amount);
    if (!Number.isFinite(amountDollars) || amountDollars < 0) {
      setError("Enter a valid dollar amount.");
      return;
    }
    startTransition(async () => {
      const res = await createBudgetItemAction({
        title,
        vendor: vendor || null,
        category,
        amountDollars,
        purchasedDate: purchasedDate || null,
        renewalDate: renewalDate || null,
        status,
        courseId: courseId || null,
        schoolYearId: schoolYearId || null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTitle("");
      setVendor("");
      setRenewalDate("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Total Spent
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCurrencyCents(summary.totalSpentCents)}
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Planned Budget
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {formatCurrencyCents(summary.totalPlannedCents)}
          </div>
        </div>
        <div className="ui-card p-4">
          <div className="text-xs font-medium uppercase tracking-wider text-muted">
            Reimbursed
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums text-success">
            {formatCurrencyCents(summary.totalReimbursedCents)}
          </div>
        </div>
      </div>

      {upcomingRenewals.length > 0 ? (
        <section className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-100">
          <h2 className="font-semibold">Upcoming Renewals (Next 90 Days)</h2>
          <ul className="mt-2 space-y-1 text-xs">
            {upcomingRenewals.map((r) => (
              <li key={r.id}>
                <strong>{r.renewalDate}</strong> — {r.title} ({r.source})
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form onSubmit={handleAdd} className="ui-card space-y-3 p-5">
        <h2 className="text-base font-semibold">Add Curriculum Expense</h2>
        <div className="grid items-end gap-3 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Item (e.g., Geometry Workbook Set)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="ui-input"
          />
          <input
            type="text"
            placeholder="Vendor / Publisher"
            value={vendor}
            onChange={(e) => setVendor(e.target.value)}
            className="ui-input"
          />
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as BudgetCategory)}
            className="ui-input"
          >
            {BUDGET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {budgetCategoryLabel(c)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="Amount ($)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="ui-input"
            required
          />
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as BudgetStatus)}
            className="ui-input"
          >
            {BUDGET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Purchased date"
            value={purchasedDate}
            onChange={(e) => setPurchasedDate(e.target.value)}
            className="ui-input"
          />
          <label className="block text-xs">
            <span className="text-muted">Renewal date (optional)</span>
            <input
              type="date"
              value={renewalDate}
              onChange={(e) => setRenewalDate(e.target.value)}
              className="ui-input mt-1 w-full"
            />
          </label>
          <select
            aria-label="Course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="ui-input"
          >
            <option value="">No linked course</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            aria-label="School year"
            value={schoolYearId}
            onChange={(e) => setSchoolYearId(e.target.value)}
            className="ui-input"
          >
            <option value="">No school year</option>
            {schoolYears.map((y) => (
              <option key={y.id} value={y.id}>
                {y.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={isPending}
            className="ui-btn-primary h-9 px-4 text-sm font-medium"
          >
            Add Expense
          </button>
          {error ? (
            <span role="alert" className="text-xs text-danger">
              {error}
            </span>
          ) : null}
        </div>
      </form>

      <div className="ui-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/70 text-[11.5px] uppercase tracking-wider text-muted">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Item</th>
              <th className="px-4 py-2.5 font-semibold">Category</th>
              <th className="px-4 py-2.5 font-semibold">Status</th>
              <th className="px-4 py-2.5 font-semibold">Date / Renewal</th>
              <th className="px-4 py-2.5 text-right font-semibold">Amount</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-8 text-center text-sm text-muted"
                >
                  No curriculum expenses tracked yet.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2.5">
                    <div className="font-medium">{item.title}</div>
                    <div className="text-xs text-muted">
                      {[item.vendor, item.courseTitle, item.schoolYearName]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {budgetCategoryLabel(item.category)}
                  </td>
                  <td className="px-4 py-2.5 text-xs capitalize">
                    {item.status}
                  </td>
                  <td className="px-4 py-2.5 text-xs tabular-nums">
                    {item.purchasedDate ?? "—"}
                    {item.renewalDate ? (
                      <div className="text-amber-700 dark:text-amber-300">
                        Renews {item.renewalDate}
                      </div>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 text-right font-medium tabular-nums">
                    {formatCurrencyCents(item.amountCents)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        startTransition(async () => {
                          await deleteBudgetItemAction(item.id);
                          router.refresh();
                        });
                      }}
                      className="text-xs text-danger hover:underline"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
