import { describe, expect, it } from "vitest";
import {
  buildIcsCalendar,
  escapeIcsText,
  foldIcsLine,
  formatIcsDateValue,
  nextIsoDay,
  sanitizeIcsFilename,
} from "@/domain/ics";

describe("ics domain helpers", () => {
  it("escapes RFC 5545 special characters", () => {
    expect(escapeIcsText("Math; Quiz, #1\nLine 2\\end")).toBe(
      "Math\\; Quiz\\, #1\\nLine 2\\\\end",
    );
  });

  it("folds lines exceeding 75 octets", () => {
    const longLine = `SUMMARY:${"A".repeat(120)}`;
    const folded = foldIcsLine(longLine);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    expect(Buffer.byteLength(lines[0], "utf8")).toBeLessThanOrEqual(75);
    expect(lines[1].startsWith(" ")).toBe(true);
  });

  it("formats compact dates and computes exclusive next day", () => {
    expect(formatIcsDateValue("2026-12-31")).toBe("20261231");
    expect(nextIsoDay("2026-12-31")).toBe("2027-01-01");
  });

  it("builds a valid VCALENDAR payload and skips invalid dates", () => {
    const body = buildIcsCalendar({
      calendarName: "Homeschool Town, Test",
      now: new Date("2026-12-28T12:00:00Z"),
      events: [
        {
          uid: "lesson-1@homeschool-town",
          title: "Algebra: Lesson 1, Equations",
          date: "2026-12-28",
          description: "Complete exercises\nCheck answers",
          categories: "Lesson",
        },
        {
          uid: "bad@homeschool-town",
          title: "Should skip",
          date: "invalid-date",
        },
      ],
    });

    expect(body).toContain("BEGIN:VCALENDAR\r\n");
    expect(body).toContain("X-WR-CALNAME:Homeschool Town\\, Test\r\n");
    expect(body).toContain("DTSTAMP:20261228T120000Z\r\n");
    expect(body).toContain("DTSTART;VALUE=DATE:20261228\r\n");
    expect(body).toContain("DTEND;VALUE=DATE:20261229\r\n");
    expect(body).toContain("SUMMARY:Algebra: Lesson 1\\, Equations\r\n");
    expect(body).toContain("DESCRIPTION:Complete exercises\\nCheck answers\r\n");
    expect(body).not.toContain("Should skip");
    expect(body.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("sanitizes filenames", () => {
    expect(sanitizeIcsFilename("Homeschool Town — Jane Doe")).toBe(
      "homeschool-town-jane-doe.ics",
    );
    expect(sanitizeIcsFilename("!!!")).toBe("homeschool-town-calendar.ics");
  });
});
