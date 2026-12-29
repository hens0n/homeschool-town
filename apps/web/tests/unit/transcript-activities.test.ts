import { describe, expect, it } from "vitest";
import {
  activitiesServiceCsv,
  computeServiceHoursProgress,
  formatGradeSpan,
  groupActivitiesForTranscript,
  honorLevelLabel,
  serviceLogHref,
} from "@/domain/transcript-activities";

describe("transcript activities domain", () => {
  it("formats grade spans cleanly", () => {
    expect(formatGradeSpan([])).toBe("—");
    expect(formatGradeSpan([10])).toBe("10");
    expect(formatGradeSpan([9, 10, 11, 12])).toBe("9–12");
    expect(formatGradeSpan([11, 9, 10, 12, 10])).toBe("9–12");
    expect(formatGradeSpan([9, 11, 12])).toBe("9, 11–12");
    expect(formatGradeSpan([8, 10, 12])).toBe("8, 10, 12");
  });

  it("groups multi-session activities, tracks verified hours, and excludes hidden entries", () => {
    const summary = groupActivitiesForTranscript([
      {
        id: "1",
        activity: "Food Bank Sorting",
        category: "volunteer",
        organization: "Oak Ridge Food Bank",
        positionRole: "Volunteer",
        gradeLevel: 9,
        supervisorName: "Jane Doe",
        supervisorContact: "jane@example.com",
        verified: true,
        includeOnTranscript: true,
        activityDate: "2026-09-10",
        hours: 4,
        notes: null,
      },
      {
        id: "2",
        activity: "food bank sorting",
        category: "volunteer",
        organization: "oak ridge food bank",
        positionRole: "Shift Lead",
        gradeLevel: 10,
        supervisorName: "Jane Doe",
        supervisorContact: null,
        verified: false,
        includeOnTranscript: true,
        activityDate: "2027-01-12",
        hours: 6.5,
        notes: null,
      },
      {
        id: "3",
        activity: "Casual Yardwork",
        category: "volunteer",
        organization: null,
        positionRole: null,
        gradeLevel: 9,
        supervisorName: null,
        supervisorContact: null,
        verified: false,
        includeOnTranscript: false,
        activityDate: "2026-10-01",
        hours: 5,
        notes: null,
      },
      {
        id: "4",
        activity: "Youth Symphony",
        category: "arts",
        organization: "City Symphony",
        positionRole: "First Violin",
        gradeLevel: 9,
        supervisorName: null,
        supervisorContact: null,
        verified: true,
        includeOnTranscript: true,
        activityDate: "2026-11-01",
        hours: 20,
        notes: null,
      },
    ]);

    expect(summary.communityService).toHaveLength(1);
    expect(summary.communityService[0]).toMatchObject({
      activity: "Food Bank Sorting",
      organization: "Oak Ridge Food Bank",
      positionRole: "Shift Lead",
      gradeSpan: "9–10",
      totalHours: 10.5,
      verifiedHours: 4,
      allVerified: false,
      sessionCount: 2,
    });
    expect(summary.extracurriculars).toHaveLength(1);
    expect(summary.totalVolunteerHours).toBe(10.5);
    expect(summary.verifiedVolunteerHours).toBe(4);
    expect(summary.totalExtracurricularHours).toBe(20);
    expect(summary.totalActivityHours).toBe(30.5);
    expect(summary.hoursByGrade).toEqual({ 9: 24, 10: 6.5 });
  });

  it("computes service hours target progress", () => {
    expect(
      computeServiceHoursProgress({
        loggedHours: 15,
        verifiedHours: 10,
        targetHours: 40,
      }),
    ).toEqual({
      loggedHours: 15,
      verifiedHours: 10,
      targetHours: 40,
      remainingHours: 25,
      percentComplete: 38,
      met: false,
    });

    expect(
      computeServiceHoursProgress({
        loggedHours: 45,
        verifiedHours: 40,
        targetHours: 40,
      }).met,
    ).toBe(true);

    expect(
      computeServiceHoursProgress({
        loggedHours: 10,
        verifiedHours: 0,
        targetHours: null,
      }).percentComplete,
    ).toBeNull();
  });

  it("formats honor labels, service log href, and verification CSV", () => {
    expect(honorLevelLabel("national")).toBe("National");
    expect(
      serviceLogHref({ studentId: "abc", schoolName: "Oak Academy" }),
    ).toBe("/profile/transcript/service-log?student=abc&school=Oak+Academy");
    expect(serviceLogHref({ studentId: "abc", schoolName: "  " })).toBeNull();

    const csv = activitiesServiceCsv([
      {
        activityDate: "2026-12-10",
        studentName: "Alice",
        activity: "Food Bank",
        category: "volunteer",
        organization: "Oak Ridge, TN",
        positionRole: "Lead",
        gradeLevel: 10,
        hours: 6.5,
        verified: true,
        supervisorName: "Jane Doe",
        supervisorContact: "jane@example.com",
        includeOnTranscript: true,
        notes: "Weekend shift",
      },
    ]);
    expect(csv).toContain("Organization,Role,Grade,Hours,Verified,Supervisor");
    expect(csv).toContain('"Oak Ridge, TN"');
    expect(csv).toContain("Yes,Jane Doe,jane@example.com,Yes,Weekend shift");
  });
});
