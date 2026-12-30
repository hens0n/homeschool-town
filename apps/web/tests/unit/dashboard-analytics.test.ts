import { describe, expect, it } from "vitest";
import {
  buildRenewalAlerts,
  countRenewalsFromAlerts,
} from "@/domain/alerts";
import {
  buildContextualDailySummary,
  buildGradeTrendSeries,
  buildWeeklyInstructionalHours,
  formatHoursLabel,
  startOfWeekMondayISO,
} from "@/domain/dashboard-analytics";

describe("dashboard-analytics", () => {
  it("resolves Monday start of week across weekends", () => {
    expect(startOfWeekMondayISO("2026-12-29")).toBe("2026-12-28"); // Tue -> Mon
    expect(startOfWeekMondayISO("2026-12-27")).toBe("2026-12-21"); // Sun -> prev Mon
    expect(startOfWeekMondayISO("2026-12-28")).toBe("2026-12-28"); // Mon -> Mon
  });

  it("aggregates weekly instructional hours across all 5 sources", () => {
    const summary = buildWeeklyInstructionalHours({
      todayISO: "2026-12-29",
      weekCount: 3,
      targetHours: 10,
      lessonEvents: [{ dateISO: "2026-12-28", seconds: 3600 }],
      videoEvents: [{ dateISO: "2026-12-29", seconds: 1800 }],
      readingEvents: [{ dateISO: "2026-12-29", minutes: 90 }],
      tripEvents: [{ dateISO: "2026-12-22", hours: 2.5 }],
      activityEvents: [{ dateISO: "2026-12-16", hours: 1.5 }],
    });

    expect(summary.buckets).toHaveLength(3);
    expect(summary.buckets[0]).toMatchObject({
      startISO: "2026-12-14",
      activitiesHours: 1.5,
      totalHours: 1.5,
    });
    expect(summary.buckets[1]).toMatchObject({
      startISO: "2026-12-21",
      tripsHours: 2.5,
      totalHours: 2.5,
    });
    expect(summary.buckets[2]).toMatchObject({
      label: "This Wk",
      isCurrentWeek: true,
      lessonsHours: 1.5,
      readingHours: 1.5,
      totalHours: 3,
    });
    expect(summary.thisWeekHours).toBe(3);
    expect(summary.deltaPercent).toBe(50);
    expect(summary.hasAnyHours).toBe(true);
    expect(formatHoursLabel(0)).toBe("0h");
    expect(formatHoursLabel(3)).toBe("3h");
    expect(formatHoursLabel(2.5)).toBe("2.5h");
  });

  it("builds cumulative 8-week grade trend series per student", () => {
    const trend = buildGradeTrendSeries({
      todayISO: "2026-12-29",
      weekCount: 4,
      students: [
        { id: "s1", name: "Maya" },
        { id: "s2", name: "Leo" },
      ],
      records: [
        { studentId: "s1", studentName: "Maya", dateISO: "2026-12-08", pointsEarned: 8, pointsPossible: 10 },
        { studentId: "s1", studentName: "Maya", dateISO: "2026-12-28", pointsEarned: 10, pointsPossible: 10 },
      ],
    });

    expect(trend.labels).toHaveLength(4);
    expect(trend.hasAnyData).toBe(true);
    expect(trend.series[0].points).toEqual([80, 80, 80, 90]);
    expect(trend.series[0].deltaPercent).toBe(10);
    expect(trend.series[1].points).toEqual([null, null, null, null]);
    expect(trend.overallDeltaPercent).toBe(10);
  });

  it("builds renewal alerts and contextual daily summary", () => {
    const renewalAlerts = buildRenewalAlerts([
      {
        id: "budget-1",
        title: "Teaching Textbooks",
        source: "Budget",
        renewalDate: "2027-01-10",
        amountCents: 8900,
      },
      {
        id: "course-2",
        title: "Spanish II",
        source: "Course License",
        renewalDate: "2027-01-20",
      },
    ]);

    expect(renewalAlerts).toHaveLength(2);
    expect(renewalAlerts[0]).toMatchObject({
      id: "renewal-budget-1",
      kind: "RENEWAL",
      studentId: null,
      viewHref: "/budget",
      panelMessage: "Teaching Textbooks renews 2027-01-10 ($89)",
    });
    expect(countRenewalsFromAlerts(renewalAlerts)).toBe(2);

    expect(
      buildContextualDailySummary({
        todayISO: "2026-12-29",
        readyToGradeCount: 3,
        renewalCount: 1,
        thisWeekHours: 14.5,
        lateCount: 0,
      }),
    ).toBe("Tuesday, Dec 29 · 3 items to grade · 14.5h logged this week · 1 upcoming renewal");
  });
});
