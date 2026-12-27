import { describe, expect, it } from "vitest";
import {
  computeAutoScheduleDates,
  diffPlannerDrafts,
  formatCourseScheduleSummary,
  scheduleDaysToWeekdayNumbers,
  toPlannerDrafts,
  type PlannerLessonRow,
} from "@/domain/course-planner";

const ROWS: PlannerLessonRow[] = [
  {
    id: "l1",
    title: "Lesson 1",
    dueLabel: "Day 1",
    dueDate: "2026-11-16",
    sortOrder: 1,
    skipped: false,
    progressPercent: 100,
  },
  {
    id: "l2",
    title: "Lesson 2",
    dueLabel: "Day 2",
    dueDate: "2026-11-17",
    sortOrder: 2,
    skipped: true,
    progressPercent: 100,
  },
  {
    id: "l3",
    title: "Lesson 3",
    dueLabel: "Day 3",
    dueDate: "2026-11-18",
    sortOrder: 3,
    skipped: false,
    progressPercent: 0,
  },
];

describe("course planner domain", () => {
  it("maps rows to drafts with included = !skipped", () => {
    expect(toPlannerDrafts(ROWS)).toEqual([
      { id: "l1", included: true, dueDate: "2026-11-16" },
      { id: "l2", included: false, dueDate: "2026-11-17" },
      { id: "l3", included: true, dueDate: "2026-11-18" },
    ]);
  });

  it("auto-schedules included lessons across weekdays, skipping weekends and excluded lessons", () => {
    const drafts = toPlannerDrafts(ROWS);
    // 2026-11-20 is Friday; next weekday is Monday 2026-11-23
    expect(computeAutoScheduleDates(drafts, "2026-11-20")).toEqual([
      { id: "l1", included: true, dueDate: "2026-11-20" },
      { id: "l2", included: false, dueDate: "2026-11-17" },
      { id: "l3", included: true, dueDate: "2026-11-23" },
    ]);
  });

  it("diffs only changed drafts into planner updates", () => {
    const initial = toPlannerDrafts(ROWS);
    const edited = [
      { id: "l1", included: true, dueDate: "2026-11-16" },
      { id: "l2", included: true, dueDate: "2026-11-17" },
      { id: "l3", included: true, dueDate: "2026-11-25" },
    ];
    expect(diffPlannerDrafts(initial, edited)).toEqual([
      { lessonId: "l2", dueDate: "2026-11-17", skipped: false },
      { lessonId: "l3", dueDate: "2026-11-25", skipped: false },
    ]);
    expect(diffPlannerDrafts(initial, initial)).toEqual([]);
  });

  it("auto-schedules using custom course days and lessonsPerDay", () => {
    const drafts = [
      { id: "l1", included: true, dueDate: "" },
      { id: "l2", included: true, dueDate: "" },
      { id: "l3", included: true, dueDate: "" },
    ];
    const mwf = scheduleDaysToWeekdayNumbers(["Mon", "Wed", "Fri"]);
    expect(mwf).toEqual([1, 3, 5]);
    // 2026-11-16 is Monday; 2 lessons/day places l1 & l2 on Mon, l3 on Wed
    expect(computeAutoScheduleDates(drafts, "2026-11-16", mwf, 2)).toEqual([
      { id: "l1", included: true, dueDate: "2026-11-16" },
      { id: "l2", included: true, dueDate: "2026-11-16" },
      { id: "l3", included: true, dueDate: "2026-11-18" },
    ]);
    expect(formatCourseScheduleSummary(["Mon", "Wed", "Fri"], 2)).toBe(
      "Mon/Wed/Fri · 2/day",
    );
    expect(
      formatCourseScheduleSummary(["Mon", "Tue", "Wed", "Thu", "Fri"], 1),
    ).toBe("Mon–Fri · 1/day");
  });
});
