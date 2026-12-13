import { describe, expect, it } from "vitest";
import {
  calendarGoToDateHref,
  calendarViewTitle,
  filterCalendarChips,
  formatISODate,
  lessonIsSkipped,
  monthGridDays,
  parseCalendarView,
  rangeForView,
  shiftFocus,
  startOfWeek,
  weekDays,
  parseISODate,
} from "@/domain/calendar";

describe("calendar domain", () => {
  it("starts week on Monday", () => {
    // 2026-11-18 is Wednesday
    expect(formatISODate(startOfWeek(parseISODate("2026-11-18")))).toBe(
      "2026-11-16",
    );
  });

  it("builds week range and days", () => {
    expect(rangeForView("2026-11-18", "week")).toEqual({
      from: "2026-11-16",
      to: "2026-11-22",
    });
    expect(weekDays("2026-11-18")).toEqual([
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
    ]);
  });

  it("builds month range", () => {
    expect(rangeForView("2026-11-18", "month")).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("builds day and agenda ranges", () => {
    expect(rangeForView("2026-11-10", "day")).toEqual({
      from: "2026-11-10",
      to: "2026-11-10",
    });
    expect(rangeForView("2026-11-18", "agenda")).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("shifts week and month", () => {
    expect(shiftFocus("2026-11-16", "week", 1)).toBe("2026-11-23");
    expect(shiftFocus("2026-11-16", "month", -1)).toBe("2026-10-01");
    expect(shiftFocus("2026-11-10", "day", 1)).toBe("2026-11-11");
    expect(shiftFocus("2026-11-18", "agenda", -1)).toBe("2026-10-01");
  });

  it("month grid includes leading/trailing week days", () => {
    const days = monthGridDays("2026-11-15");
    expect(days[0]).toBe("2026-10-26"); // Mon before Nov 1 (Sun)
    expect(days.at(-1)).toBe("2026-12-06");
  });

  it("parses calendar views including day and agenda", () => {
    expect(parseCalendarView("day")).toBe("day");
    expect(parseCalendarView("agenda")).toBe("agenda");
    expect(parseCalendarView("month")).toBe("month");
    expect(parseCalendarView(undefined)).toBe("week");
  });

  it("titles day and agenda views", () => {
    expect(calendarViewTitle("2026-11-10", "day")).toBe(
      "Tuesday, November 10, 2026",
    );
    expect(calendarViewTitle("2026-12-05", "agenda")).toBe(
      "December 2026 Agenda",
    );
  });

  it("hides skipped chips unless Show Skipped Lessons is on", () => {
    const chips = [
      { id: "a", skipped: false },
      { id: "b", skipped: true },
    ];
    expect(filterCalendarChips(chips, false).map((c) => c.id)).toEqual(["a"]);
    expect(filterCalendarChips(chips, true).map((c) => c.id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("builds a Go to date link that keeps the current view", () => {
    expect(
      calendarGoToDateHref({
        pathname: "/calendar",
        view: "week",
        date: "2026-11-23",
      }),
    ).toBe("/calendar?view=week&date=2026-11-23");
    expect(
      calendarGoToDateHref({
        pathname: "/student/calendar",
        view: "day",
        date: "2026-11-18",
        showSkipped: true,
      }),
    ).toBe("/student/calendar?view=day&date=2026-11-18&skipped=1");
    expect(
      calendarGoToDateHref({
        pathname: "/calendar",
        view: "agenda",
        date: "2026-12-01",
        studentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      }),
    ).toBe(
      "/calendar?view=agenda&date=2026-12-01&student=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    );
    expect(
      calendarGoToDateHref({
        pathname: "/calendar",
        view: "month",
        date: "not-a-date",
      }),
    ).toBeNull();
  });

  it("marks a lesson skipped only when every taking is Skipped", () => {
    expect(lessonIsSkipped([])).toBe(false);
    expect(lessonIsSkipped([{ status: "Skipped" }])).toBe(true);
    expect(
      lessonIsSkipped([{ status: "Skipped" }, { status: "Done" }]),
    ).toBe(false);
  });
});
