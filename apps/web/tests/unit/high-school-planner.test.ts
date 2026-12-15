import { describe, expect, it } from "vitest";
import {
  ALABAMA_TRACK_PRESETS,
  DEFAULT_ALABAMA_COURSE_POOL,
  DEFAULT_ALABAMA_MILESTONES,
  defaultSubjectTargets,
  nextCourseStatus,
  parseMilestones,
  parseSubjectTargets,
  summarizePlanCredits,
} from "@/domain/high-school-planner";

describe("high-school-planner domain", () => {
  it("Alabama Option A and Option B presets both total 24 credits", () => {
    const optionASum = Object.values(
      ALABAMA_TRACK_PRESETS.alabama_option_a.targets,
    ).reduce((acc, n) => acc + n, 0);
    const optionBSum = Object.values(
      ALABAMA_TRACK_PRESETS.alabama_option_b.targets,
    ).reduce((acc, n) => acc + n, 0);

    expect(optionASum).toBe(24);
    expect(optionBSum).toBe(24);
    expect(ALABAMA_TRACK_PRESETS.alabama_option_b.targets.math).toBe(2);
    expect(ALABAMA_TRACK_PRESETS.alabama_option_b.targets.science).toBe(2);
  });

  it("summarizes credits by subject, status, and grade level", () => {
    const targets = defaultSubjectTargets("alabama_option_a");
    const summary = summarizePlanCredits(
      [
        { subjectArea: "english", gradeLevel: 9, credits: 1, status: "completed" },
        { subjectArea: "english", gradeLevel: 10, credits: 1, status: "in_progress" },
        { subjectArea: "english", gradeLevel: 11, credits: 1, status: "planned" },
        { subjectArea: "english", gradeLevel: 12, credits: 1, status: "planned" },
        { subjectArea: "math", gradeLevel: 8, credits: 1, status: "completed" },
        { subjectArea: "health", gradeLevel: 10, credits: 0.5, status: "planned" },
      ],
      targets,
    );

    const english = summary.subjects.find((s) => s.key === "english")!;
    expect(english.completed).toBe(1);
    expect(english.inProgress).toBe(1);
    expect(english.planned).toBe(2);
    expect(english.total).toBe(4);
    expect(english.remaining).toBe(0);
    expect(english.met).toBe(true);

    const health = summary.subjects.find((s) => s.key === "health")!;
    expect(health.total).toBe(0.5);
    expect(health.met).toBe(true);

    const math = summary.subjects.find((s) => s.key === "math")!;
    expect(math.total).toBe(1);
    expect(math.remaining).toBe(3);
    expect(math.met).toBe(false);

    expect(summary.totalTarget).toBe(24);
    expect(summary.totalCompleted).toBe(2);
    expect(summary.totalInProgress).toBe(1);
    expect(summary.totalPlanned).toBe(2.5);
    expect(summary.totalCredits).toBe(5.5);
    expect(summary.totalRemaining).toBe(18.5);
    expect(summary.allRequirementsMet).toBe(false);
    expect(summary.creditsByGrade).toEqual({
      8: 1,
      9: 1,
      10: 1.5,
      11: 1,
      12: 1,
    });
  });

  it("supports custom parent-tweaked subject credit targets", () => {
    const customTargets = parseSubjectTargets(
      JSON.stringify({
        english: 4,
        math: 3,
        science: 3,
        social_studies: 3,
        pe: 1,
        career_prep: 0.5,
        health: 0.5,
        cte_lang_arts: 2,
        electives: 5,
      }),
    );

    const summary = summarizePlanCredits([], customTargets);
    expect(summary.totalTarget).toBe(22);
    expect(summary.subjects.find((s) => s.key === "math")?.target).toBe(3);
    expect(summary.subjects.find((s) => s.key === "electives")?.target).toBe(5);
  });

  it("falls back safely on malformed JSON for targets and milestones", () => {
    expect(parseSubjectTargets("{bad json")).toEqual(
      defaultSubjectTargets("alabama_option_a"),
    );
    expect(parseMilestones("not-json")).toEqual(DEFAULT_ALABAMA_MILESTONES);
  });

  it("cycles course statuses planned -> in_progress -> completed -> planned", () => {
    expect(nextCourseStatus("planned")).toBe("in_progress");
    expect(nextCourseStatus("in_progress")).toBe("completed");
    expect(nextCourseStatus("completed")).toBe("planned");
  });

  it("includes default Alabama courses across all subject areas", () => {
    const subjectsInPool = new Set(
      DEFAULT_ALABAMA_COURSE_POOL.map((c) => c.subjectArea),
    );
    expect(subjectsInPool.size).toBe(9);
  });
});
