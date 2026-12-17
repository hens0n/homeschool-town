import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("parent dashboard widgets", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows ready-for-review count and shortcut links", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "1 ready for review" }),
    ).toBeVisible();

    const overview = page.getByRole("region", {
      name: "Course Progress Overview",
    });
    const geometry = overview.getByRole("link", { name: /Geometry/ });
    await expect(geometry).toContainText("Student User");
    await expect(geometry).toContainText("Course Week 2 of 3");
    await expect(geometry).toContainText("80% B");
    await geometry.click();
    await expect(page).toHaveURL(/\/courses\/33333333-3333-4333-8333-333333333333$/);
    await page.goto("/dashboard");

    const upcoming = page.getByRole("region", { name: "Upcoming" });
    await expect(upcoming.getByText("No upcoming lessons")).toBeVisible();

    await expect(
      page.getByRole("region", { name: "At-a-glance summary" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Student Snapshots" }),
    ).toContainText("Student User");
    await expect(
      page.getByRole("region", { name: "Needs Attention" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Calendar Events" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Reading List" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Recent Notes" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "1 ready for review" }).click();
    await expect(page).toHaveURL(/\/assignments/);
    await expect(
      page.getByRole("heading", { name: "Assignments" }),
    ).toBeVisible();

    await page.goto("/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Courses" })
      .click();
    await expect(page).toHaveURL(/\/courses$/);

    await page.goto("/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Calendar" })
      .click();
    await expect(page).toHaveURL(/\/calendar/);

    await page.goto("/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Gradebook" })
      .click();
    await expect(page).toHaveURL(/\/gradebook$/);

    await page.goto("/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Assignments" })
      .click();
    await expect(page).toHaveURL(/\/assignments/);
  });
});
