import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const COURSE2_ID = "33333333-3333-4333-8333-333333333334";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student gradebook flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows own courses and read-only tabs", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.getByRole("banner").getByRole("link", { name: "Gradebook" }).click();
    await expect(page).toHaveURL(/\/student\/gradebook$/);
    await expect(
      page.getByRole("heading", { name: "My Gradebook", exact: true }),
    ).toBeVisible();

    const geometryCard = page.getByRole("article", {
      name: "Geometry",
      exact: true,
    });
    await expect(geometryCard.getByText("80% B", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("article", { name: "Algebra", exact: true }),
    ).toHaveCount(0);
    await expect(geometryCard).not.toContainText("Student User");

    await geometryCard.getByRole("link", { name: "View Gradebook" }).click();
    await expect(page).toHaveURL(new RegExp(`/student/gradebook/${COURSE_ID}$`));
    await expect(
      page.getByRole("heading", { name: "Geometry", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Your Grade: 80% B")).toBeVisible();
    await page.getByLabel("Search").fill("zzzz");
    await expect(page.getByText("No Assignments Found")).toBeVisible();
    await page.getByLabel("Search").fill("");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Graded)" }),
    ).toContainText("Nov 16");
    const gradedRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" });
    await expect(gradedRow).toContainText("4 / 5 · 80% B");
    await gradedRow
      .getByRole("link", { name: "Geometry Quiz (Graded)", exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${COURSE_ID}/${LESSON_1_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();
    await page.goto(`/student/gradebook/${COURSE_ID}`);
    await expect(gradedRow).toContainText("4 / 5 · 80% B");
    await expect(
      page.getByRole("button", { name: "Show Report Periods" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Grade", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Review", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);

    const tabs = page.getByRole("tablist", { name: "Gradebook tabs" });
    await tabs.getByRole("tab", { name: "Ungraded", exact: true }).click();
    await expect(page).toHaveURL(/tab=ungraded/);
    await expect(
      page.getByRole("columnheader", { name: "Possible Points" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toContainText("6");
    await page.getByLabel("Search").fill("Available");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toContainText("3");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toHaveCount(0);
    await page.getByLabel("Search").fill("");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Edit Lesson" }),
    ).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Skipped", exact: true }).click();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Skipped)" }),
    ).toBeVisible();

    const other = await page.goto(`/student/gradebook/${COURSE2_ID}`);
    expect(other?.status()).toBe(404);
  });
});
