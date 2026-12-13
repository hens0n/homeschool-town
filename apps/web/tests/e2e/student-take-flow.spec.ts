import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const INCOMPLETE_TAKING_ID = "55555555-5555-4555-8555-555555555555";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student take assessment flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("student submits quiz and parent sees ready for review", async ({
    page,
  }) => {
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
    await expect(
      page.getByRole("heading", { name: "Available Assessments" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toBeVisible();

    await page
      .getByRole("link", { name: "Start Task", exact: true })
      .and(
        page.locator(`a[href="/assessment/take/${INCOMPLETE_TAKING_ID}"]`),
      )
      .click();

    await expect(page).toHaveURL(
      new RegExp(`/assessment/take/${INCOMPLETE_TAKING_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Geometry Quiz (Available)" }),
    ).toBeVisible();

    await expect(page.getByText("Question 1 of 3")).toBeVisible();
    await page.getByLabel(/Question 1 of 3/).fill("available-1");
    await page.getByRole("button", { name: "Next Question" }).click();
    await page.getByLabel(/Question 2 of 3/).fill("available-2");
    await page.getByRole("button", { name: "Next Question" }).click();
    await page.getByLabel(/Question 3 of 3/).fill("wrong-3");
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
    await expect(page.getByText("Available Question 1")).toBeVisible();
    await expect(page.getByText("Available Question 3")).toBeVisible();
    await page.getByRole("button", { name: "Submit Assessment" }).click();
    await expect(page).toHaveURL(/\/student\/assignments/);

    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/assignments");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toBeVisible();
    await expect(
      page.locator(`a[href="/assessment/review/${INCOMPLETE_TAKING_ID}"]`),
    ).toBeVisible();
  });
});
