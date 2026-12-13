import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("parent assignments actions and empty state", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows Skip and Edit Lesson on Ready for Review and No Assignments Found when empty", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/assignments");
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Clear Done Items", exact: true }),
    ).toBeVisible();
    const answeredRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(answeredRow).toBeVisible();
    await expect(
      answeredRow.getByRole("button", { name: "Skip", exact: true }),
    ).toBeVisible();
    await answeredRow
      .getByRole("link", { name: "Edit Lesson", exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${COURSE_ID}/${LESSON_1_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();

    await page.goto("/assignments?tab=completed");
    const gradedRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" });
    await expect(gradedRow).toBeVisible();
    await expect(
      gradedRow.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);
    await expect(
      gradedRow.getByRole("link", { name: "Edit Lesson", exact: true }),
    ).toHaveCount(0);

    await page.goto("/assignments?tab=skipped");
    const skippedRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Skipped)" });
    await expect(skippedRow).toBeVisible();
    await expect(
      skippedRow.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);
    await expect(
      skippedRow.getByRole("button", { name: "Unskip", exact: true }),
    ).toBeVisible();
    await expect(
      skippedRow.getByRole("link", { name: "Edit Lesson", exact: true }),
    ).toBeVisible();

    await page.goto("/assignments?tab=late");
    await expect(
      page.getByRole("tab", { name: "Late", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: "Geometry Quiz (Available)" }),
    ).toBeVisible();

    await page.goto("/assignments?tab=future");
    await expect(
      page.getByRole("tab", { name: "Future", exact: true }),
    ).toHaveAttribute("aria-selected", "true");

    await page.goto("/assignments");
    await page
      .getByRole("combobox", { name: "Student filter" })
      .selectOption({ label: "Student Two" });
    await expect(page.getByText("No Assignments Found")).toBeVisible();

    await page
      .getByRole("combobox", { name: "Student filter" })
      .selectOption({ label: "All Students" });
    await expect(answeredRow).toBeVisible();
    await answeredRow
      .getByRole("button", { name: "Skip", exact: true })
      .click();
    await expect(page.getByText("No Assignments Found")).toBeVisible();

    await page.getByRole("tab", { name: "Skipped", exact: true }).click();
    const answeredSkipped = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(answeredSkipped).toBeVisible();
    await expect(
      answeredSkipped.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);
    await answeredSkipped
      .getByRole("button", { name: "Unskip", exact: true })
      .click();
    await expect(answeredSkipped).toHaveCount(0);
  });
});
