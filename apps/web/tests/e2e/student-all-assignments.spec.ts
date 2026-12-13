import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student all assignments section", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows Completed, Future, and Late read-only tabs", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/student/assignments");
    const allSection = page.getByRole("region", { name: "All Assignments" });
    await expect(
      allSection.getByRole("heading", { name: "All Assignments", exact: true }),
    ).toBeVisible();
    await expect(
      allSection.getByRole("button", {
        name: "Manage Assignments",
        exact: true,
      }),
    ).toBeVisible();
    await allSection
      .getByRole("button", { name: "Manage Assignments", exact: true })
      .click();
    await expect(
      allSection.getByRole("button", { name: "Save", exact: true }),
    ).toBeVisible();
    await expect(
      allSection.getByRole("button", { name: "Cancel", exact: true }),
    ).toBeVisible();
    await allSection.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(
      allSection.getByRole("button", {
        name: "Manage Assignments",
        exact: true,
      }),
    ).toBeVisible();

    const tabs = allSection.getByRole("tablist", {
      name: "All Assignments tabs",
    });
    await expect(
      tabs.getByRole("tab", { name: "Completed", exact: true }),
    ).toHaveAttribute("aria-selected", "true");

    const gradedRow = allSection
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" });
    await expect(gradedRow).toContainText("Nov 16");
    await expect(gradedRow).toContainText("Graded");
    await expect(gradedRow).toContainText("4 / 5 · 80% B");

    const answeredRow = allSection
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(answeredRow).toContainText("Nov 16");
    await expect(answeredRow).toContainText("Done");
    await expect(answeredRow).toContainText("—");

    await expect(
      allSection.getByRole("link", { name: "Grade", exact: true }),
    ).toHaveCount(0);
    await expect(
      allSection.getByRole("link", { name: "Review", exact: true }),
    ).toHaveCount(0);
    await expect(
      allSection.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Future", exact: true }).click();
    await expect(page).toHaveURL(/\/student\/assignments\?tab=future$/);
    await expect(allSection.getByText("No Assignments Found")).toBeVisible();

    await tabs.getByRole("tab", { name: "Late", exact: true }).click();
    await expect(page).toHaveURL(/\/student\/assignments\?tab=late$/);
    const lateRow = allSection
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Available)" });
    await expect(lateRow).toContainText("Nov 17");
    await expect(lateRow).toContainText("Incomplete");
    await expect(lateRow).toContainText("—");
    await expect(
      allSection.getByRole("link", { name: "Grade", exact: true }),
    ).toHaveCount(0);
    await expect(
      allSection.getByRole("link", { name: "Review", exact: true }),
    ).toHaveCount(0);
    await expect(
      allSection.getByRole("button", { name: "Skip", exact: true }),
    ).toHaveCount(0);
  });
});
