import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Parent Reports (/reports)", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("navigates months, switches metrics and tabs, and filters by student", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { name: "Reports" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();

    // Open fixture month (November 2026 has 4 seeded lessons across Geometry and Algebra)
    await page.goto("/reports?month=2026-11");
    await expect(page.getByText("Nov 01–30, 2026")).toBeVisible();
    await expect(page.getByText("Total 4 lessons")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Lesson 1 — Expressions" }),
    ).toBeVisible();

    // Switch metric to Days and Hours
    await page.getByRole("link", { name: "Days" }).click();
    await expect(page.getByText("Total 3 days")).toBeVisible();
    await page.getByRole("link", { name: "Hours" }).click();
    await expect(page.getByText("Total 0:00")).toBeVisible();

    // Switch to Assignments tab
    await page.getByRole("tab", { name: "Assignments" }).click();
    await expect(page.getByText("Geometry Quiz (Graded)")).toBeVisible();
    await expect(page.getByText("80% B")).toBeVisible();
    await expect(page.getByText("Geometry Quiz (Skipped)")).toBeVisible();

    // Switch to Videos tab
    await page.getByRole("tab", { name: "Videos" }).click();
    await expect(
      page.getByText("No video activity in this period."),
    ).toBeVisible();

    // Filter by Student Two (only Algebra lesson in Nov 2026)
    await page.goto(
      "/reports?month=2026-11&student=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );
    await expect(page.getByText("Total 1 lesson")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Lesson 1 — Expressions" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Lesson 1 — Points and Lines" }),
    ).toHaveCount(0);
  });
});
