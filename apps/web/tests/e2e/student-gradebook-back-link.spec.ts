import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student gradebook back link", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("student and parent course back links use the correct labels", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/student/gradebook/${COURSE_ID}`);
    const studentBack = page.getByRole("link", {
      name: "Back to My Gradebook",
      exact: true,
    });
    await expect(studentBack).toBeVisible();
    await expect(studentBack).toHaveAttribute("href", "/student/gradebook");
    await expect(
      page.getByRole("link", { name: "Back to Gradebook", exact: true }),
    ).toHaveCount(0);

    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/gradebook/${COURSE_ID}`);
    const parentBack = page.getByRole("link", {
      name: "Back to Gradebook",
      exact: true,
    });
    await expect(parentBack).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to My Gradebook", exact: true }),
    ).toHaveCount(0);
  });
});