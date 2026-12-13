import { describe, expect, it } from "vitest";
import { takingInReportPeriod } from "@/domain/gradebook";
import { countUnreadNoteAlerts, formatNotesCsv } from "@/domain/notes";
import {
  isLessonLockedByWorkAhead,
  shellAppearanceClasses,
} from "@/domain/settings";
import {
  filterWalkthroughVideos,
  findFaqById,
  WALKTHROUGH_VIDEOS,
} from "@/domain/support";

describe("support FAQ detail and walkthrough video filtering", () => {
  it("finds FAQ by id and returns null for unknown ids", () => {
    const faq = findFaqById("grant-retake");
    expect(faq?.title).toContain("retake");
    expect(findFaqById("nonexistent")).toBeNull();
  });

  it("filters walkthrough videos by query", () => {
    const matches = filterWalkthroughVideos(WALKTHROUGH_VIDEOS, "calendar");
    expect(matches).toHaveLength(1);
    expect(matches[0]?.id).toBe("calendar-and-reschedule");
  });
});

describe("notes alerts and CSV export", () => {
  it("counts unread note alerts and formats UTF-8 BOM CSV", () => {
    const items = [
      {
        id: "1",
        title: "Geometry Reminder",
        body: 'Review "chapter 1", then quiz',
        courseId: null,
        courseTitle: "Geometry",
        lessonId: null,
        lessonTitle: "Lesson 1",
        tags: [{ id: "t1", name: "Math" }],
        enableAlert: true,
        alertRead: false,
        createdAt: "2026-11-16T00:00:00.000Z",
      },
      {
        id: "2",
        title: "Read Alert",
        body: "Done",
        courseId: null,
        courseTitle: null,
        lessonId: null,
        lessonTitle: null,
        tags: [],
        enableAlert: true,
        alertRead: true,
        createdAt: "2026-11-16T00:00:00.000Z",
      },
    ];
    expect(countUnreadNoteAlerts(items)).toBe(1);
    const csv = formatNotesCsv(items);
    expect(csv.startsWith("\uFEFFTitle,Course,Lesson,Tags,Alert,Body,Created")).toBe(
      true,
    );
    expect(csv).toContain('"Review ""chapter 1"", then quiz"');
    expect(csv).toContain(",Unread,");
    expect(csv).toContain(",Read,");
  });
});

describe("shell appearance and workAhead settings", () => {
  it("maps fontSize and colorTheme to data attributes and classes", () => {
    const appearance = shellAppearanceClasses({
      fontSize: "large",
      colorTheme: "blue",
    });
    expect(appearance.dataTheme).toBe("blue");
    expect(appearance.dataFontSize).toBe("large");
    expect(appearance.className).toContain("text-[17px]");
    expect(appearance.className).toContain("accent-blue-600");
  });

  it("locks future lessons only when workAhead is false", () => {
    expect(isLessonLockedByWorkAhead("2026-11-20", "2026-11-16", false)).toBe(
      true,
    );
    expect(isLessonLockedByWorkAhead("2026-11-16", "2026-11-16", false)).toBe(
      false,
    );
    expect(isLessonLockedByWorkAhead("2026-11-20", "2026-11-16", true)).toBe(
      false,
    );
  });
});

describe("report period filtering", () => {
  it("matches due dates inside inclusive period range", () => {
    const period = { startDate: "2026-11-01", endDate: "2026-11-30" };
    expect(takingInReportPeriod("2026-11-16", period)).toBe(true);
    expect(takingInReportPeriod("2026-12-01", period)).toBe(false);
    expect(takingInReportPeriod(null, period)).toBe(false);
    expect(takingInReportPeriod(null, null)).toBe(true);
  });
});
