import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Reset Password on /profile", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("student validates errors, resets password inline, and logs back in with new password", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/profile");
    await page.getByRole("button", { name: "Reset Password" }).click();

    const form = page.getByRole("form", { name: "Reset Password" });
    await expect(form).toBeVisible();

    // Wrong current password rejected
    await form.getByLabel("Current Password").fill("wrongpass");
    await form.getByLabel("New Password", { exact: true }).fill("newstudent123");
    await form.getByLabel("Confirm New Password").fill("newstudent123");
    await form.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Current password is incorrect")).toBeVisible();

    // Valid reset succeeds
    await form.getByLabel("Current Password").fill("student123");
    await form.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Password updated.")).toBeVisible();
    await expect(form).toHaveCount(0);

    // Log out and log back in with new password
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);

    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("newstudent123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);
  });
});
