import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student manage assignments", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("toggles manage UI on student course page only", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/student/gradebook/${COURSE_ID}`);
    await expect(
      page.getByRole("button", { name: "Manage Assignments", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toHaveCount(0);

    const gradedRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" });
    await expect(gradedRow).toContainText("4 / 5 · 80% B");

    await page
      .getByRole("button", { name: "Manage Assignments", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Manage Assignments", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Search" })).toBeVisible();
    await expect(gradedRow.getByRole("textbox")).toHaveCount(0);
    await expect(gradedRow.getByRole("spinbutton")).toHaveCount(0);
    await expect(gradedRow).toContainText("4 / 5 · 80% B");

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Manage Assignments", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toHaveCount(0);

    await page
      .getByRole("button", { name: "Manage Assignments", exact: true })
      .click();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Manage Assignments", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toHaveCount(0);

    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/gradebook/${COURSE_ID}`);
    await expect(
      page.getByRole("button", { name: "Manage Assignments", exact: true }),
    ).toHaveCount(0);
  });
});