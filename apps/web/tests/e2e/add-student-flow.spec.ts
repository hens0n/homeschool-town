import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Add Student modal on /profile", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent adds a new student, sees them in My Students and filter, and student logs in", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/profile");
    await page.getByRole("button", { name: "Add Student" }).click();

    const dialog = page.getByRole("dialog", { name: "Add Student" });
    await expect(dialog).toBeVisible();

    // Duplicate email rejected
    await dialog.getByLabel("Name").fill("Duplicate Student");
    await dialog.getByLabel("Email").fill("student@example.com");
    await dialog.getByLabel("Password").fill("student123");
    await dialog.getByRole("button", { name: "Add student" }).click();
    await expect(
      dialog.getByText("An account with this email already exists"),
    ).toBeVisible();

    // New student succeeds
    await dialog.getByLabel("Name").fill("Student Three");
    await dialog.getByLabel("Email").fill("student3@example.com");
    await dialog.getByLabel("Password").fill("student345");
    await dialog.getByRole("button", { name: "Add student" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(
      page.getByRole("link", { name: "Student Three" }),
    ).toBeVisible();
    await expect(
      page
        .getByLabel("Student filter")
        .locator("option", { hasText: "Student Three" }),
    ).toHaveCount(1);

    // Log out and sign in as the new student
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student3@example.com");
    await page.getByLabel("Password").fill("student345");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Student Three" }),
    ).toBeVisible();
  });
});
