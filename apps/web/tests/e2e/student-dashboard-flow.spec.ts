import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student dashboard widgets", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows available count and shortcut links", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "1 available assessment" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Course Progress Overview" }),
    ).toBeVisible();
    const geometryRow = page.getByRole("link", {
      name: /Geometry.*Course Week 2 of 3.*80% B/,
    });
    await expect(geometryRow).toBeVisible();
    await expect(geometryRow).toHaveAttribute(
      "href",
      "/student/courses/33333333-3333-4333-8333-333333333333",
    );
    await expect(page.getByRole("heading", { name: "Upcoming" })).toBeVisible();
    await expect(page.getByText("No upcoming lessons")).toBeVisible();

    await expect(
      page.getByRole("region", { name: "At-a-glance summary" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Ready to Take" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Recent Grades" }),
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

    await page.getByRole("button", { name: "Show My Assignments" }).click();
    await expect(
      page.getByRole("tablist", { name: "Student dashboard assignment status" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "1 available assessment" }).click();
    await expect(page).toHaveURL(/\/student\/assignments/);
    await expect(
      page.getByRole("heading", { name: "Available Assessments" }),
    ).toBeVisible();

    await page.goto("/student/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Courses" })
      .click();
    await expect(page).toHaveURL(/\/student\/courses$/);

    await page.goto("/student/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Calendar" })
      .click();
    await expect(page).toHaveURL(/\/student\/calendar/);

    await page.goto("/student/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Assignments" })
      .click();
    await expect(page).toHaveURL(/\/student\/assignments/);

    await page.goto("/student/dashboard");
    await page
      .getByRole("navigation", { name: "Shortcuts" })
      .getByRole("link", { name: "Gradebook" })
      .click();
    await expect(page).toHaveURL(/\/student\/gradebook$/);
    await expect(
      page.getByRole("heading", { name: "My Gradebook", exact: true }),
    ).toBeVisible();
  });
});
