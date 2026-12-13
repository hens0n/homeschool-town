import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Course Planner", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent opens Planner from course detail, reschedules and toggles lessons, and student does not see Planner", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}`);
    await page.getByRole("link", { name: "Planner" }).click();
    await expect(page).toHaveURL(new RegExp(`/courses/planner/${COURSE_ID}$`));
    await expect(
      page.getByRole("heading", { name: "Geometry — Course Planner" }),
    ).toBeVisible();

    const saveBtn = page.getByRole("button", { name: "Save & Reschedule" });
    const cancelBtn = page.getByRole("button", { name: "Cancel Changes" });
    await expect(saveBtn).toBeDisabled();
    await expect(cancelBtn).toBeDisabled();

    // Edit a date and cancel restores original value
    const lesson1Date = page.getByLabel(
      "Due date for Lesson 1 — Points and Lines",
    );
    await expect(lesson1Date).toHaveValue("2026-11-16");
    await lesson1Date.fill("2026-11-30");
    await expect(saveBtn).toBeEnabled();
    await cancelBtn.click();
    await expect(lesson1Date).toHaveValue("2026-11-16");
    await expect(saveBtn).toBeDisabled();

    // Auto-Schedule Weekdays from Friday 2026-11-20 and Save & Reschedule
    await page.getByLabel("Start Date").fill("2026-11-20");
    await page
      .getByRole("button", { name: "Auto-Schedule Weekdays" })
      .click();
    await expect(lesson1Date).toHaveValue("2026-11-20");
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();
    await expect(saveBtn).toBeDisabled();

    // Persists on reload and shows up on Calendar
    await page.reload();
    await expect(lesson1Date).toHaveValue("2026-11-20");

    await page.goto("/calendar?view=day&date=2026-11-20");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();

    // Student course detail does not show Planner
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/student/courses/${COURSE_ID}`);
    await expect(page.getByRole("link", { name: "Planner" })).toHaveCount(0);
  });
});
