import { describe, expect, it } from "vitest";
import {
  attendanceCsv,
  formatAttendanceHours,
  summarizeAttendance,
} from "@/domain/attendance";
import {
  findUpcomingRenewals,
  formatCurrencyCents,
  isAllowedPortfolioMime,
  isSafeHttpUrl,
  routineTaskAppliesOnDate,
  summarizeActivityHours,
  summarizeBudgetItems,
  summarizeReadingLogs,
} from "@/domain/records";

describe("attendance domain", () => {
  it("summarizes attendance days, hours, and target progress", () => {
    const s = summarizeAttendance(
      [
        { status: "present", instructionalMinutes: 240 },
        { status: "present", instructionalMinutes: 180 },
        { status: "sick", instructionalMinutes: 120 },
        { status: "holiday", instructionalMinutes: 0 },
        { status: "excused", instructionalMinutes: 0 },
        { status: "absent", instructionalMinutes: 0 },
      ],
      10,
    );
    expect(s.presentDays).toBe(2);
    expect(s.sickDays).toBe(1);
    expect(s.holidayDays).toBe(1);
    expect(s.excusedDays).toBe(1);
    expect(s.absentDays).toBe(1);
    expect(s.totalHours).toBe(7); // sick minutes excluded
    expect(s.remainingDays).toBe(8);
    expect(s.progressPercent).toBe(20);
  });

  it("formats hours and builds compliance CSV", () => {
    expect(formatAttendanceHours(45)).toBe("45m");
    expect(formatAttendanceHours(120)).toBe("2h");
    expect(formatAttendanceHours(150)).toBe("2h 30m");
    const csv = attendanceCsv([
      {
        recordDate: "2026-12-28",
        studentName: "Alice",
        status: "present",
        instructionalMinutes: 240,
        notes: "Co-op, lab",
      },
    ]);
    expect(csv).toContain("Date,Student,Status,Hours,Minutes,Notes");
    expect(csv).toContain('"Co-op, lab"');
  });
});

describe("logs, routine, portfolio, and budget domain", () => {
  it("summarizes reading logs and volunteer hours", () => {
    expect(
      summarizeReadingLogs([
        { pages: 120, minutesRead: 90 },
        { pages: 80, minutesRead: 30 },
      ]),
    ).toEqual({ totalBooks: 2, totalPages: 200, totalHours: 2 });

    expect(
      summarizeActivityHours([
        { category: "volunteer", hours: 3.5 },
        { category: "sport", hours: 5 },
        { category: "volunteer", hours: 1.5 },
      ]),
    ).toEqual({ totalHours: 10, volunteerHours: 5 });
  });

  it("evaluates routine task recurrence rules", () => {
    // 2026-12-28 is Monday, 2026-12-27 is Sunday
    expect(
      routineTaskAppliesOnDate(
        { recurrence: "daily", dueDate: null, isActive: true },
        "2026-12-27",
      ),
    ).toBe(true);
    expect(
      routineTaskAppliesOnDate(
        { recurrence: "weekdays", dueDate: null, isActive: true },
        "2026-12-28",
      ),
    ).toBe(true);
    expect(
      routineTaskAppliesOnDate(
        { recurrence: "weekdays", dueDate: null, isActive: true },
        "2026-12-27",
      ),
    ).toBe(false);
    expect(
      routineTaskAppliesOnDate(
        { recurrence: "once", dueDate: "2026-12-28", isActive: true },
        "2026-12-28",
      ),
    ).toBe(true);
    expect(
      routineTaskAppliesOnDate(
        { recurrence: "daily", dueDate: null, isActive: false },
        "2026-12-28",
      ),
    ).toBe(false);
  });

  it("validates portfolio uploads and external URLs", () => {
    expect(isAllowedPortfolioMime("application/pdf")).toBe(true);
    expect(isAllowedPortfolioMime("image/png")).toBe(true);
    expect(isAllowedPortfolioMime("text/html")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/essay")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("summarizes budget items and upcoming renewals", () => {
    const summary = summarizeBudgetItems([
      { category: "curriculum", amountCents: 10000, status: "purchased" },
      { category: "books", amountCents: 2550, status: "purchased" },
      { category: "coop_fee", amountCents: 5000, status: "planned" },
      { category: "supplies", amountCents: 1500, status: "reimbursed" },
    ]);
    expect(summary.totalSpentCents).toBe(12550);
    expect(summary.totalPlannedCents).toBe(5000);
    expect(summary.totalReimbursedCents).toBe(1500);
    expect(formatCurrencyCents(12550)).toBe("$125.50");

    const renewals = findUpcomingRenewals(
      [
        { id: "past", renewalDate: "2026-12-01" },
        { id: "soon", renewalDate: "2027-01-15" },
        { id: "later", renewalDate: "2027-08-01" },
        { id: "none", renewalDate: null },
      ],
      "2026-12-28",
      60,
    );
    expect(renewals.map((r) => r.id)).toEqual(["soon"]);
  });
});
