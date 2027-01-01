import { describe, expect, it } from "vitest";
import { buildHelpRequestAlerts } from "@/domain/alerts";
import {
  buildAttendanceHeatmapMonths,
  summarizeAttendance,
} from "@/domain/attendance";
import {
  computeDayWorkload,
  diffISODays,
  formatDurationMinutes,
} from "@/domain/calendar";
import { QUICK_FEEDBACK_CHIPS, quickScorePresets } from "@/domain/grading";
import {
  computeDailyProgress,
  computeStudyStreak,
  formatTimerClock,
} from "@/domain/today";

describe("attendance goals and heatmap", () => {
  it("tracks both configurable day and instructional-hour targets", () => {
    const summary = summarizeAttendance(
      [
        { status: "present", instructionalMinutes: 300 },
        { status: "present", instructionalMinutes: 240 },
        { status: "sick", instructionalMinutes: 0 },
      ],
      100,
      500,
    );

    expect(summary.presentDays).toBe(2);
    expect(summary.targetDays).toBe(100);
    expect(summary.remainingDays).toBe(98);
    expect(summary.totalHours).toBe(9);
    expect(summary.targetHours).toBe(500);
    expect(summary.remainingHours).toBe(491);
    expect(summary.hoursProgressPercent).toBe(2);
  });

  it("builds multi-month attendance heatmaps with intensity buckets", () => {
    const months = buildAttendanceHeatmapMonths(
      [
        {
          recordDate: "2026-12-01",
          status: "present",
          instructionalMinutes: 300,
        },
        {
          recordDate: "2026-12-02",
          status: "present",
          instructionalMinutes: 180,
        },
        {
          recordDate: "2026-12-03",
          status: "sick",
          instructionalMinutes: 0,
        },
      ],
      "2026-12-15",
      3,
    );

    expect(months).toHaveLength(3);
    expect(months[2].label).toBe("December 2026");
    expect(months[2].presentDays).toBe(2);
    expect(months[2].totalHours).toBe(8);
    const dec1 = months[2].days.find((d) => d.iso === "2026-12-01");
    const dec2 = months[2].days.find((d) => d.iso === "2026-12-02");
    const dec3 = months[2].days.find((d) => d.iso === "2026-12-03");
    expect(dec1?.intensity).toBe("full");
    expect(dec2?.intensity).toBe("present");
    expect(dec3?.intensity).toBe("sick_excused");
  });
});

describe("calendar workload and date diff", () => {
  it("computes light, balanced, and heavy day workloads skipping skipped lessons", () => {
    expect(computeDayWorkload([]).level).toBe("empty");
    expect(computeDayWorkload([{ estimatedMinutes: 45 }]).level).toBe("light");
    expect(
      computeDayWorkload([
        { estimatedMinutes: 60 },
        { estimatedMinutes: 75 },
        { estimatedMinutes: 90, skipped: true },
      ]),
    ).toMatchObject({
      totalMinutes: 135,
      label: "2h 15m",
      level: "balanced",
    });
    expect(
      computeDayWorkload([
        { estimatedMinutes: 90 },
        { estimatedMinutes: 90 },
        { estimatedMinutes: 80 },
      ]).level,
    ).toBe("heavy");
  });

  it("formats minutes and computes exact ISO day deltas", () => {
    expect(formatDurationMinutes(45)).toBe("45m");
    expect(formatDurationMinutes(120)).toBe("2h");
    expect(formatDurationMinutes(135)).toBe("2h 15m");
    expect(diffISODays("2026-11-16", "2026-11-19")).toBe(3);
    expect(diffISODays("2026-11-19", "2026-11-16")).toBe(-3);
  });
});

describe("student today progress, streak, and timer", () => {
  it("computes daily completion progress", () => {
    const res = computeDailyProgress({
      lessonsTotal: 3,
      lessonsCompleted: 2,
      tasksTotal: 4,
      tasksCompleted: 3,
    });
    expect(res).toEqual({
      completedCount: 5,
      totalCount: 7,
      percent: 71,
      allDone: false,
    });
  });

  it("computes consecutive study streaks ending today or yesterday", () => {
    expect(
      computeStudyStreak(
        ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"],
        "2026-12-31",
      ),
    ).toBe(4);
    expect(
      computeStudyStreak(["2026-12-29", "2026-12-30"], "2026-12-31"),
    ).toBe(2);
    expect(computeStudyStreak(["2026-12-28"], "2026-12-31")).toBe(0);
  });

  it("formats timer clocks cleanly", () => {
    expect(formatTimerClock(0)).toBe("00:00");
    expect(formatTimerClock(125)).toBe("02:05");
    expect(formatTimerClock(3661)).toBe("1:01:01");
  });
});

describe("grading presets and help request alerts", () => {
  it("builds quick score presets and feedback chips", () => {
    expect(quickScorePresets(1)).toEqual([
      { label: "0", value: 0 },
      { label: "0.5", value: 0.5 },
      { label: "1 Full", value: 1 },
    ]);
    expect(quickScorePresets(5)).toEqual([
      { label: "0", value: 0 },
      { label: "2.5", value: 2.5 },
      { label: "5 Full", value: 5 },
    ]);
    expect(QUICK_FEEDBACK_CHIPS.length).toBeGreaterThanOrEqual(4);
  });

  it("builds parent HELP alerts pointing to the lesson", () => {
    const alerts = buildHelpRequestAlerts([
      {
        id: "req-1",
        studentId: "stu-1",
        studentName: "Maya",
        courseId: "c-1",
        lessonId: "l-1",
        courseTitle: "Geometry",
        lessonTitle: "Lesson 2",
        message: "Stuck on triangle congruence proof #4",
      },
    ]);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      id: "help-req-1",
      kind: "HELP",
      viewHref: "/courses/c-1/l-1",
    });
  });
});
