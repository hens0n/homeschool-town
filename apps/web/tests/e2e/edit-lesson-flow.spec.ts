import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Edit Lesson modal", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent edits lesson title, date, and overview; student does not see Edit Lesson", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();

    // Cancel discards changes
    await page.getByRole("button", { name: "Edit Lesson" }).click();
    const dialog = page.getByRole("dialog", { name: "Edit Lesson" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("Unsaved Title");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();

    // Save persists changes
    await page.getByRole("button", { name: "Edit Lesson" }).click();
    await dialog.getByLabel("Title").fill("Lesson 1 — Points, Lines & Planes");
    await dialog.getByLabel("Date").fill("2026-11-20");
    await dialog
      .getByLabel("Lesson Details")
      .fill("Updated overview with plane definitions.");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points, Lines & Planes" }),
    ).toBeVisible();
    await expect(page.getByText("Day 1, Nov 20")).toBeVisible();
    await expect(
      page.getByText("Updated overview with plane definitions."),
    ).toBeVisible();

    // Reload confirms persistence
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points, Lines & Planes" }),
    ).toBeVisible();

    // Student does not see Edit Lesson
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points, Lines & Planes" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit Lesson" }),
    ).toHaveCount(0);
  });
});
