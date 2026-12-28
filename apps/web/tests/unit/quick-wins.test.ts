import { describe, expect, it } from "vitest";
import { buildStudentAlerts } from "@/domain/alerts";
import { canStudentReviewTaking } from "@/domain/settings";
import { formatElapsedTimer } from "@/domain/take-steps";
import {
  computeFourYearTranscriptSummary,
  plannerTranscriptHref,
} from "@/domain/transcript";

describe("quick wins domain logic", () => {
  it("formats elapsed timer accurately", () => {
    expect(formatElapsedTimer(-5)).toBe("0:00");
    expect(formatElapsedTimer(9)).toBe("0:09");
    expect(formatElapsedTimer(125)).toBe("2:05");
    expect(formatElapsedTimer(3661)).toBe("1:01:01");
  });

  it("honors enableAllReviewByParent in canStudentReviewTaking", () => {
    expect(
      canStudentReviewTaking({
        flow: "OnlineAssessment",
        status: "Submitted",
        allowImmediateReview: false,
        enableAllReviewByParent: false,
      }),
    ).toBe("pending");
    expect(
      canStudentReviewTaking({
        flow: "OnlineAssessment",
        status: "Submitted",
        allowImmediateReview: false,
        enableAllReviewByParent: true,
      }),
    ).toBe("review");
    expect(
      canStudentReviewTaking({
        flow: "Other",
        status: "Submitted",
        allowImmediateReview: true,
        enableAllReviewByParent: true,
      }),
    ).toBe("none");
  });

  it("builds student alerts and hides scores when allowSeeGrades is false", () => {
    const visible = buildStudentAlerts({
      retakes: [
        {
          takingId: "t1",
          title: "Quiz 1",
          courseTitle: "Algebra",
          attemptNumber: 2,
        },
      ],
      comments: [
        {
          takingId: "t2",
          title: "Test 1",
          courseTitle: "Biology",
          commentCount: 2,
        },
      ],
      graded: [
        {
          takingId: "t3",
          title: "Quiz 2",
          courseTitle: "History",
          courseId: "c1",
          pointsEarned: 18,
          pointsPossible: 20,
          allowSeeGrades: true,
        },
      ],
      upcoming: [
        {
          lessonId: "l1",
          courseId: "c1",
          title: "Lesson 5",
          courseTitle: "History",
          dueDate: "2026-12-30",
        },
      ],
    });

    expect(visible.map((a) => a.kind)).toEqual([
      "RETAKE",
      "COMMENT",
      "GRADED",
      "UPCOMING",
    ]);
    expect(visible[2].panelMessage).toContain("18/20");
    expect(visible[2].viewHref).toBe("/student/gradebook/c1");

    const hidden = buildStudentAlerts({
      retakes: [],
      comments: [],
      graded: [
        {
          takingId: "t3",
          title: "Quiz 2",
          courseTitle: "History",
          courseId: "c1",
          pointsEarned: 18,
          pointsPossible: 20,
          allowSeeGrades: false,
        },
      ],
      upcoming: [],
    });
    expect(hidden[0].panelMessage).not.toContain("18/20");
    expect(hidden[0].viewHref).toBe("/student/assignments");
  });

  it("computes 4-year transcript with unweighted and weighted GPA by grade level", () => {
    const summary = computeFourYearTranscriptSummary([
      {
        id: "1",
        title: "Algebra I",
        subjectArea: "math",
        gradeLevel: 8,
        credits: 1,
        honorsLevel: "standard",
        status: "completed",
        gradePercent: 95,
      },
      {
        id: "2",
        title: "Honors English 9",
        subjectArea: "english",
        gradeLevel: 9,
        credits: 1,
        honorsLevel: "honors",
        status: "completed",
        gradePercent: 92,
      },
      {
        id: "3",
        title: "AP Chemistry",
        subjectArea: "science",
        gradeLevel: 9,
        credits: 1,
        honorsLevel: "ap_de",
        status: "completed",
        gradePercent: 85,
      },
      {
        id: "4",
        title: "PE",
        subjectArea: "pe",
        gradeLevel: 9,
        credits: 0.5,
        honorsLevel: "standard",
        status: "completed",
        gradePercent: null,
      },
      {
        id: "5",
        title: "Failed Elective",
        subjectArea: "electives",
        gradeLevel: 10,
        credits: 1,
        honorsLevel: "honors",
        status: "completed",
        gradePercent: 50,
      },
    ]);

    expect(summary.sections.map((s) => s.gradeLevel)).toEqual([8, 9, 10]);
    expect(summary.sections[0].unweightedGpa).toBe(4);
    expect(summary.sections[0].weightedGpa).toBe(4);
    // 9th grade: Honors A (4.0 / 4.5) + AP B (3.0 / 4.0) over 2 GPA credits; PE adds 0.5 earned without GPA
    expect(summary.sections[1].unweightedGpa).toBe(3.5);
    expect(summary.sections[1].weightedGpa).toBe(4.25);
    expect(summary.sections[1].creditsEarned).toBe(2.5);
    // 10th grade: F earns 0 credits and 0.0 weighted GPA (no honors bonus on F)
    expect(summary.sections[2].creditsEarned).toBe(0);
    expect(summary.sections[2].weightedGpa).toBe(0);
    expect(summary.totalCreditsEarned).toBe(3.5);
    expect(summary.totalCreditsPlanned).toBe(4.5);
  });

  it("builds planner transcript href", () => {
    expect(
      plannerTranscriptHref({ studentId: "abc", schoolName: "Oak Academy" }),
    ).toBe("/profile/transcript?student=abc&school=Oak+Academy&mode=planner");
    expect(
      plannerTranscriptHref({ studentId: "abc", schoolName: "   " }),
    ).toBeNull();
  });
});
