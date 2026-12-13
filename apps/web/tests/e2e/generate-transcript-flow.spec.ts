import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Generate Transcript modal and printable page", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent generates a printable transcript from /profile and student does not see the button", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/profile");
    await page.getByRole("button", { name: "Generate Transcript" }).click();

    const dialog = page.getByRole("dialog", { name: "Generate Transcript" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Print" }),
    ).toBeDisabled();

    await dialog.getByLabel("School Name").fill("Oak Home Academy");
    await dialog.getByLabel("Student").selectOption(STUDENT_ID);
    await dialog.getByLabel("Start Date").fill("2026-08-01");
    await dialog.getByLabel("End Date").fill("2026-12-31");

    const printBtn = dialog.getByRole("button", { name: "Print" });
    await expect(printBtn).toBeEnabled();
    await printBtn.click();

    await expect(page).toHaveURL(/\/profile\/transcript\?/);
    const target = page.locator("#printTarget");
    await expect(target).toBeVisible();
    await expect(
      target.getByRole("heading", { name: "Oak Home Academy" }),
    ).toBeVisible();
    await expect(target.getByText("Student User")).toBeVisible();
    await expect(target.getByText("Geometry")).toBeVisible();
    await expect(target.getByText("Total Credits Earned:")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();

    // Student does not see Generate Transcript on /profile
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/profile");
    await expect(
      page.getByRole("button", { name: "Generate Transcript" }),
    ).toHaveCount(0);
  });
});
