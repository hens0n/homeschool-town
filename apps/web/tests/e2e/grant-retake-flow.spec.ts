import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ANSWERED_TAKING_ID = "11111111-1111-4111-8111-111111111111";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("grant retake flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent grants retake and student sees new attempt", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/assessment/review/${ANSWERED_TAKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Grant Retake" }),
    ).toBeVisible();

    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Grant Retake" }).click();
    await expect(
      page.getByText(
        "Retake granted. The student has a new Incomplete attempt.",
      ),
    ).toBeVisible();

    await page.goto(`/assessment/review/${ANSWERED_TAKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();
    await expect(page.getByText("Incorrect Answers Only")).toBeVisible();

    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Assignments" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Available Assessments" }),
    ).toBeVisible();

    const retakeRow = page
      .getByRole("region", { name: "Available Assessments" })
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(retakeRow).toBeVisible();
    await retakeRow
      .getByRole("link", { name: "Start Task", exact: true })
      .click();

    await expect(page).toHaveURL(/\/assessment\/take\//);
    await expect(
      page.getByRole("heading", { name: "Geometry Quiz (Answered)" }),
    ).toBeVisible();
    await expect(page.getByLabel(/Question 1/)).toHaveValue("");
  });
});
