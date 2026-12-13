import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student available assessments search", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("filters the list and restores it when cleared", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Assignments" })
      .click();
    await expect(page).toHaveURL(/\/student\/assignments/);

    const available = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Available)" });
    await expect(available).toBeVisible();
    await expect(
      available.getByRole("link", { name: "Start Task", exact: true }),
    ).toBeVisible();
    await expect(
      available.getByRole("link", { name: "Start", exact: true }),
    ).toHaveCount(0);

    await page.getByLabel("Search").fill("Available");
    await expect(available).toBeVisible();

    await page.getByLabel("Search").fill("zzzz");
    await expect(available).toHaveCount(0);
    await expect(page.getByText("No available assessments.")).toBeVisible();

    await page.getByLabel("Search").fill("");
    await expect(available).toBeVisible();
    await expect(
      available.getByRole("link", { name: "Start Task", exact: true }),
    ).toBeVisible();

    const courseFilter = page.getByLabel("Course");
    await expect(courseFilter).toHaveValue("");
    await courseFilter.selectOption("Geometry");
    await expect(available).toBeVisible();

    await page.getByLabel("Search").fill("zzzz");
    await expect(available).toHaveCount(0);
    await expect(page.getByText("No available assessments.")).toBeVisible();

    await page.getByLabel("Search").fill("");
    await courseFilter.selectOption("");
    await expect(available).toBeVisible();
  });
});
