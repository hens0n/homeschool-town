import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Calendar lesson chip menu and Reschedule Tools", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent uses chip menu to move/reschedule/skip and uses Reschedule Tools", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/calendar?view=agenda&date=2026-11-16");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();

    // 1. Chip menu -> Move to Next Day (2026-11-16 -> 2026-11-17)
    await page
      .getByRole("button", {
        name: "Actions for Lesson 1 — Points and Lines",
      })
      .click();
    await page.getByRole("menuitem", { name: "Move to Next Day" }).click();

    await page.goto("/calendar?view=day&date=2026-11-17");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();

    // 2. Chip menu -> Reschedule to 2026-11-19
    await page
      .getByRole("button", {
        name: "Actions for Lesson 1 — Points and Lines",
      })
      .click();
    await page.getByRole("menuitem", { name: "Reschedule" }).click();
    const rescheduleDialog = page.getByRole("dialog", {
      name: "Reschedule Lesson",
    });
    await expect(rescheduleDialog).toBeVisible();
    await rescheduleDialog.getByLabel("New Date").fill("2026-11-19");
    await rescheduleDialog.getByRole("button", { name: "Save" }).click();
    await expect(rescheduleDialog).toHaveCount(0);

    await page.goto("/calendar?view=day&date=2026-11-19");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();

    // 3. Chip menu -> Skip hides the chip when Show Skipped is off
    await page
      .getByRole("button", {
        name: "Actions for Lesson 1 — Points and Lines",
      })
      .click();
    await page.getByRole("menuitem", { name: "Skip" }).click();
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toHaveCount(0);

    // Turning on Show Skipped shows it again, and Unskip restores it
    await page
      .getByRole("checkbox", { name: "Show Skipped Lessons" })
      .click();
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: "Actions for Lesson 1 — Points and Lines",
      })
      .click();
    await page.getByRole("menuitem", { name: "Unskip" }).click();

    // 4. Reschedule Tools -> Shift Course Lessons (Geometry from 2026-11-19 to 2026-11-23)
    await page.getByRole("button", { name: "Reschedule Tools" }).click();
    const hubDialog = page.getByRole("dialog", { name: "Reschedule Tools" });
    await expect(hubDialog).toBeVisible();
    await hubDialog.getByRole("button", { name: "Shift Lessons" }).click();

    const shiftDialog = page.getByRole("dialog", {
      name: "Shift Course Lessons",
    });
    await expect(shiftDialog).toBeVisible();
    await shiftDialog.getByLabel("Student").selectOption(STUDENT_ID);
    await shiftDialog.getByLabel("Course").selectOption(COURSE_ID);
    await shiftDialog.getByLabel("Start Date").fill("2026-11-19");
    await shiftDialog.getByLabel("Destination Date").fill("2026-11-23");
    await shiftDialog.getByRole("button", { name: "Reschedule" }).click();
    await expect(shiftDialog).toHaveCount(0);

    await page.goto("/calendar?view=day&date=2026-11-23");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();

    // 5. Reschedule Tools -> Catch Up requires acknowledgement checkbox
    await page.getByRole("button", { name: "Reschedule Tools" }).click();
    await page.getByRole("button", { name: "Catch Me Up" }).click();
    const catchUpDialog = page.getByRole("dialog", {
      name: "Catch Up All Late Lessons",
    });
    await expect(
      catchUpDialog.getByRole("button", { name: "Reschedule" }),
    ).toBeDisabled();
    await catchUpDialog.getByRole("button", { name: "Cancel" }).click();

    // 6. Student calendar does NOT show Reschedule Tools or chip menu
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/student/calendar?view=day&date=2026-11-23");
    await expect(
      page.getByRole("button", { name: "Reschedule Tools" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Actions for Lesson 1 — Points and Lines",
      }),
    ).toHaveCount(0);
  });
});
