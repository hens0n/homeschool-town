import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Gradebook inline grade editing", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent edits Points Earned inline on Graded and Ungraded tabs, and student gradebook stays read-only", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/gradebook/${COURSE_ID}`);
    await expect(page.getByText("Course Grade: 80% B")).toBeVisible();

    const saveBtn = page.getByRole("button", { name: "Save", exact: true });
    await expect(saveBtn).toBeDisabled();

    // Edit existing graded row from 4 -> 5 (100% A)
    const gradedInput = page.getByLabel(
      "Points Earned for Geometry Quiz (Graded)",
    );
    await expect(gradedInput).toHaveValue("4");
    await gradedInput.fill("5");
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();

    await expect(page.getByText("Course Grade: 100% A")).toBeVisible();
    await expect(saveBtn).toBeDisabled();

    // Grade an ungraded row inline on Ungraded tab
    await page
      .getByRole("tablist", { name: "Gradebook tabs" })
      .getByRole("tab", { name: "Ungraded", exact: true })
      .click();
    const ungradedInput = page.getByLabel(
      "Points Earned for Geometry Quiz (Answered)",
    );
    await expect(ungradedInput).toHaveValue("");
    await ungradedInput.fill("6");
    await expect(saveBtn).toBeEnabled();
    await saveBtn.click();

    // Newly graded row leaves Ungraded tab and appears on Graded tab
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toHaveCount(0);

    await page
      .getByRole("tablist", { name: "Gradebook tabs" })
      .getByRole("tab", { name: "Graded", exact: true })
      .click();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toContainText("6 / 6 · 100% A");

    // Student gradebook has no inline Save button or Points Earned inputs
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/student/gradebook/${COURSE_ID}`);
    await expect(
      page.getByRole("button", { name: "Save", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByLabel("Points Earned for Geometry Quiz (Graded)"),
    ).toHaveCount(0);
  });
});
