import { describe, expect, it } from "vitest";
import {
  computeProjectedEndDate,
  estimateReportPeriodEndDates,
  formatDailyOrder,
  formatLessonsPerDay,
  formatLongCourseDate,
  getCourseColorMeta,
  parseReportPeriodEndDates,
  parseScheduleDays,
  serializeScheduleDays,
} from "@/domain/course-options";

describe("course-options domain helpers", () => {
  it("formats daily order ordinals", () => {
    expect(formatDailyOrder(1)).toBe("First");
    expect(formatDailyOrder(2)).toBe("Second");
    expect(formatDailyOrder(10)).toBe("Tenth");
    expect(formatDailyOrder(15)).toBe("#15");
  });

  it("resolves course color metadata including Raspberry and defaults to Blue", () => {
    expect(getCourseColorMeta("raspberry").label).toBe("Raspberry");
    expect(getCourseColorMeta("raspberry").swatchClass).toContain("rose");
    expect(getCourseColorMeta("unknown").value).toBe("blue");
  });

  it("parses and serializes schedule days in canonical Sun..Sat order", () => {
    expect(parseScheduleDays("Fri,Mon,Wed,Invalid,Mon")).toEqual([
      "Mon",
      "Wed",
      "Fri",
    ]);
    expect(serializeScheduleDays(["Wed", "Mon", "Fri"])).toBe("Mon,Wed,Fri");
  });

  it("formats lessons per day", () => {
    expect(formatLessonsPerDay(1)).toBe("1 Lesson Per Day");
    expect(formatLessonsPerDay(2)).toBe("2 Lessons Per Day");
  });

  it("computes projected end date across weekly schedule days", () => {
    // 2026-07-27 is a Monday; 5 lessons at 1/day Mon-Fri ends Friday 2026-07-31
    expect(
      computeProjectedEndDate({
        startDate: "2026-07-27",
        scheduleDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        lessonsPerDay: 1,
        totalLessons: 5,
      }),
    ).toBe("2026-07-31");

    // 10 lessons at 2/day Mon-Fri takes 5 school days -> Friday 2026-07-31
    expect(
      computeProjectedEndDate({
        startDate: "2026-07-27",
        scheduleDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        lessonsPerDay: 2,
        totalLessons: 10,
      }),
    ).toBe("2026-07-31");

    // Alternating weeks: 6 lessons at 1/day Mon-Fri -> 5 in week 0 (Jul 27-31), 1 in week 2 (Aug 10)
    expect(
      computeProjectedEndDate({
        startDate: "2026-07-27",
        scheduleDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        lessonsPerDay: 1,
        totalLessons: 6,
        scheduleType: "alternating_weeks",
      }),
    ).toBe("2026-08-10");

    // Returns null when missing required inputs
    expect(
      computeProjectedEndDate({
        startDate: null,
        scheduleDays: ["Mon"],
        lessonsPerDay: 1,
        totalLessons: 5,
      }),
    ).toBeNull();
  });

  it("estimates report period end dates for Semester, Quarter, and None", () => {
    const semesters = estimateReportPeriodEndDates({
      startDate: "2026-07-27",
      projectedEndDate: "2027-05-06",
      reportPeriodType: "semester",
    });
    expect(semesters).toHaveLength(2);
    expect(semesters[1]).toBe("2027-05-06");
    expect(semesters[0] > "2026-07-27" && semesters[0] < "2027-05-06").toBe(
      true,
    );

    const quarters = estimateReportPeriodEndDates({
      startDate: "2026-07-27",
      projectedEndDate: "2027-05-06",
      reportPeriodType: "quarter",
    });
    expect(quarters).toHaveLength(4);
    expect(quarters[3]).toBe("2027-05-06");

    const summer = estimateReportPeriodEndDates({
      startDate: "2026-06-01",
      projectedEndDate: "2026-07-31",
      reportPeriodType: "summer",
    });
    expect(summer).toEqual(["2026-07-31"]);

    expect(
      estimateReportPeriodEndDates({
        startDate: "2026-07-27",
        projectedEndDate: "2027-05-06",
        reportPeriodType: "none",
      }),
    ).toEqual([]);
  });

  it("formats long course dates and parses report period end date JSON", () => {
    expect(formatLongCourseDate("2027-05-06")).toBe("May 06 2027");
    expect(formatLongCourseDate(null)).toBe("—");
    expect(parseReportPeriodEndDates('["2026-12-18","2027-05-14"]')).toEqual([
      "2026-12-18",
      "2027-05-14",
    ]);
    expect(parseReportPeriodEndDates("invalid")).toEqual([]);
  });
});
