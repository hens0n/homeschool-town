import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STUDENT2_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("identity, student filter, profile", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent identity, filter, profile, logout", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await expect(page.getByText("· Parent")).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Parent User" }),
    ).toBeVisible();
    await expect(page.getByLabel("Student filter")).toBeVisible();

    await page.getByRole("banner").getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByRole("row").filter({ hasText: "Geometry" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Algebra" })).toBeVisible();

    await page.getByLabel("Student filter").selectOption(STUDENT2_ID);
    await expect(page).toHaveURL(new RegExp(`student=${STUDENT2_ID}`));
    await expect(page.getByRole("row").filter({ hasText: "Algebra" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Geometry" })).toHaveCount(0);

    await page.getByLabel("Student filter").selectOption(STUDENT_ID);
    await expect(page.getByRole("row").filter({ hasText: "Geometry" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Algebra" })).toHaveCount(0);

    await page.getByLabel("Student filter").selectOption("");
    await expect(page.getByRole("row").filter({ hasText: "Geometry" })).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "Algebra" })).toBeVisible();

    await page.getByRole("banner").getByRole("link", { name: "Parent User" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByText("parent@example.com")).toBeVisible();
    await expect(page.getByRole("heading", { name: "My Students" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Student User" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Student Two" })).toBeVisible();

    await page.getByRole("link", { name: "Student User" }).click();
    await expect(page).toHaveURL(new RegExp(`/profile/student/${STUDENT_ID}$`));
    await expect(
      page.getByRole("heading", { name: "Student User" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Student Info" }),
    ).toBeVisible();
    await expect(page.getByText("student@example.com")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Assigned Courses" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Geometry" })).toBeVisible();
    await expect(page.getByText("Course Week 2 of 3 · 80% B")).toBeVisible();

    await page.getByRole("link", { name: "Back to Parent Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
  });

  test("student identity, profile, logout", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await expect(page.getByText("· Student")).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Student User" }),
    ).toBeVisible();

    await page.getByRole("banner").getByRole("link", { name: "Student User" }).click();
    await expect(page).toHaveURL(/\/profile/);
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByText("student@example.com")).toBeVisible();
    await expect(page.getByText("Student", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
  });
});
