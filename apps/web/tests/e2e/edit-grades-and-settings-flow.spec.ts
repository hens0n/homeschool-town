import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Edit Grades inline mode and Grade Settings modal", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent edits grade inline on /assignments and updates course Grade Settings", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Edit Grades inline mode on /assignments
    await page.goto("/assignments");
    await page.getByRole("button", { name: "Edit Grades" }).click();
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();

    const pointsInput = page.getByLabel(
      "Points Earned for Geometry Quiz (Answered)",
    );
    await expect(pointsInput).toBeVisible();
    await pointsInput.fill("5");
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByText("Grades saved.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit Grades" }),
    ).toBeVisible();
    await expect(page.getByText("No Assignments Found")).toBeVisible();

    // Grade Settings modal on /gradebook/[courseId]
    await page.goto(`/gradebook/${COURSE_ID}`);
    await expect(
      page.getByText(
        "Cumulative Review 15% · Chapter Review 10% · Worktext 10% · Test 40% · Quiz 25% · 1 credit · 10-point scale · Cumulative",
      ),
    ).toBeVisible();

    await page.getByRole("button", { name: "Grade Settings" }).click();
    const dialog = page.getByRole("dialog", { name: "Grade Settings" });
    await expect(dialog).toBeVisible();

    // Invalid weight total rejected
    await dialog.getByLabel("Weight Value for Test").fill("50");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog.getByText("Weights must total 100%")).toBeVisible();

    // Valid settings persist
    await dialog.getByLabel("Credits").fill("1.5");
    await dialog.getByLabel("Grade Scale").selectOption("7-point");
    await dialog.getByLabel("Grade Display").selectOption("report_period");
    await dialog.getByLabel("Weight Value for Test").fill("50");
    await dialog.getByLabel("Weight Value for Quiz").fill("15");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(
      page.getByText(
        "Cumulative Review 15% · Chapter Review 10% · Worktext 10% · Test 50% · Quiz 15% · 1.5 credits · 7-point scale · Report Period",
      ),
    ).toBeVisible();
  });
});
