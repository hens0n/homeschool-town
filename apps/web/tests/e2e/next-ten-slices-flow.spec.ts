import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const INCOMPLETE_TAKING_ID = "55555555-5555-4555-8555-555555555555";
const GRADED_TAKING_ID = "66666666-6666-4666-8666-666666666666";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Next 10 slices end-to-end", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("exercises all 10 slices across parent and student workflows", async ({
    page,
  }) => {
    // Sign in as parent
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Slice 10: Dashboard Recent Activity & expandable All Assignments + Alerts Mark as Read
    await expect(
      page.getByRole("heading", { name: "Recent Activity" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Show All Assignments" }).click();
    await expect(
      page.getByRole("tablist", { name: "Dashboard assignment status" }),
    ).toBeVisible();

    await page.goto("/alerts");
    const markRead = page.getByRole("button", { name: "Mark as Read" }).first();
    if ((await markRead.count()) > 0) {
      await markRead.click();
    }

    // Slice 4: Course Detail Tabs (Teacher, Course Information, Course Resources) + Mark Complete / Reactivate
    await page.goto(`/courses/${COURSE_ID}`);
    await page.getByRole("tab", { name: "Teacher" }).click();
    await expect(page.getByText("Mr. Alex Rivera, MEd")).toBeVisible();
    await page.getByRole("tab", { name: "Course Information" }).click();
    await expect(page.getByText(/Euclidean concepts/)).toBeVisible();
    await page.getByRole("tab", { name: "Course Resources" }).click();
    await expect(
      page.getByText("Geometry Formula Reference Sheet"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Mark Complete" }).click();
    await expect(page.getByText("Course marked complete.")).toBeVisible();
    await page.getByRole("button", { name: "Reactivate Course" }).click();
    await expect(page.getByText("Course reactivated.")).toBeVisible();

    // Slice 5: Lesson Video Tab & Watch-Time Tracking
    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}?tab=video`);
    await expect(
      page.getByRole("heading", {
        name: "Section 1.1 — Points, Lines, and Planes",
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Mark Video Watched" }).click();
    await expect(page.getByText("Watch progress saved.")).toBeVisible();
    await expect(page.getByText("Highest Completion: 100%")).toBeVisible();

    // Slice 6: Reports Week / Day / Custom + Videos tab + Export CSV
    await page.goto("/reports?month=2026-11&tab=videos&metric=hours");
    await expect(
      page.getByRole("link", {
        name: "Section 1.1 — Points, Lines, and Planes",
      }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Week" }).click();
    await expect(page).toHaveURL(/range=week/);
    await page.getByRole("link", { name: "Custom" }).click();
    await expect(
      page.getByRole("button", { name: "Apply Range" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Export CSV" })).toBeVisible();

    // Slice 7: Library Assign Book & eTextbook Reader Shell
    await page.goto("/etextbooks");
    await page.getByRole("tab", { name: "Unassigned" }).click();
    await page
      .getByRole("article", { name: "World History Student Text" })
      .getByRole("button", { name: "Details" })
      .click();
    const bookDialog = page.getByRole("dialog", {
      name: "World History Student Text",
    });
    await bookDialog.getByRole("button", { name: "Assign" }).click();
    await bookDialog.getByRole("link", { name: "Open Textbook" }).click();
    await expect(page).toHaveURL(/\/etextbooks\/reader\/world-history-student-text/);
    await page.getByRole("button", { name: "Bookmark Page" }).click();
    await page.getByRole("button", { name: "Save Session" }).click();
    await expect(page.getByText("Reading session saved.")).toBeVisible();
    await page.getByRole("link", { name: "Close reader" }).click();
    await expect(page).toHaveURL(/\/etextbooks$/);

    // Slice 8: Calendar Add Event with Shift Lessons + Undo Reschedule
    await page.goto("/calendar?view=week&date=2026-11-16");
    await page.getByRole("button", { name: "Add Event" }).click();
    const eventDialog = page.getByRole("dialog", { name: "Add New Event" });
    await eventDialog.getByLabel("Title").fill("Field Trip Day");
    await eventDialog.getByLabel("Date").fill("2026-11-16");
    await eventDialog.getByLabel("Shift lessons off this day").check();
    await eventDialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("button", { name: "Undo Reschedule" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Undo Reschedule" }).click();
    await expect(page.getByText(/Undid:/)).toBeVisible();

    // Slice 9: Assignments Answer Key Preview & Clear Done Items
    await page.goto("/assignments");
    await page.getByRole("button", { name: "Key" }).first().click();
    await expect(page.getByRole("dialog", { name: /Answer Key/ })).toBeVisible();
    await page
      .getByRole("dialog", { name: /Answer Key/ })
      .getByRole("button", { name: "Close" })
      .click();
    await page.getByRole("button", { name: "Clear Done Items" }).click();
    await expect(page.getByRole("status")).toBeVisible();

    // Slice 3: Profile Customizations + Assessment Password + Student Customizations
    await page.goto("/profile");
    await page.getByLabel("Password Mode").selectOption("same");
    await page.getByLabel("Shared Assessment Password").fill("quizpass");
    await page.getByRole("button", { name: "Save Customizations" }).click();
    await expect(page.getByText("Customizations saved.")).toBeVisible();

    await page.goto(`/profile/student/${STUDENT_ID}`);
    await page.getByLabel("Allow Immediate Review").check();
    await page.getByRole("button", { name: "Save Student Settings" }).click();
    await expect(page.getByText("Student customizations saved.")).toBeVisible();

    // Sign out and sign in as student for Slices 1 & 2
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    // Slice 1: Student Assessment Review
    await page.goto(`/assessment/review/${GRADED_TAKING_ID}`);
    await expect(
      page.getByRole("heading", { name: /Review Assessment:/ }),
    ).toBeVisible();
    await expect(page.getByText(/Score:/)).toBeVisible();

    // Slice 2: Assessment Password Gate + TEST MODE banner + Review jump links
    await page.goto(`/assessment/take/${INCOMPLETE_TAKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Assessment Password Required" }),
    ).toBeVisible();
    await page.getByLabel("Assessment Password").fill("quizpass");
    await page.getByRole("button", { name: "Start Assessment" }).click();
    await expect(page.getByText(/TEST MODE/)).toBeVisible();
  });
});
