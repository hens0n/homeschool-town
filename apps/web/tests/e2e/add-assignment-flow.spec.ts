import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_3_ID = "44444444-4444-4444-8444-444444444443";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Add Assignment modal", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent adds an assignment to a lesson; student sees it without Add Assignment button", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_3_ID}`);
    await expect(
      page.getByRole("heading", { name: "Lesson 3 — Triangles" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Add Assignment" }).click();
    const dialog = page.getByRole("dialog", { name: "Add Assignment" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("Triangle Practice Worksheet");
    await dialog.getByLabel("Type").selectOption("EcontentTask");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(
      page.getByRole("cell", { name: "Triangle Practice Worksheet" }),
    ).toBeVisible();
    await expect(page.getByText("Lesson Progress 0%")).toBeVisible();

    // Student sees the new assignment on the lesson, without Add Assignment button
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_3_ID}`);
    await expect(
      page.getByRole("cell", { name: "Triangle Practice Worksheet" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add Assignment" }),
    ).toHaveCount(0);
  });
});
