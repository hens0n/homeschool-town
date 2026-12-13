import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("lessons progress", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent and student see progress column", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}`);
    await expect(page.getByRole("heading", { name: "Geometry" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Progress" })).toBeVisible();

    const lesson1 = page
      .getByRole("row")
      .filter({ hasText: "Lesson 1 — Points and Lines" });
    await expect(lesson1.getByText("100%")).toBeVisible();

    const lesson2 = page
      .getByRole("row")
      .filter({ hasText: "Lesson 2 — Angles" });
    await expect(lesson2.getByText("0%")).toBeVisible();

    const lesson3 = page
      .getByRole("row")
      .filter({ hasText: "Lesson 3 — Triangles" });
    await expect(
      lesson3.getByRole("cell", { name: "—", exact: true }),
    ).toBeVisible();

    await lesson2.getByRole("link", { name: "View Lesson" }).click();
    await expect(page.getByText("Lesson Progress 0%")).toBeVisible();
    await expect(page.getByText("Day 2, Nov 17")).toBeVisible();
    await expect(page.getByRole("link", { name: "Previous" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Next" })).toBeVisible();
    await page.getByRole("link", { name: "Previous" }).click();
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();
    await expect(page.getByText("Lesson Progress 100%")).toBeVisible();
    await expect(page.getByText("Day 1, Nov 16")).toBeVisible();
    await expect(page.getByRole("link", { name: "Previous" })).toHaveCount(0);

    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/student/courses/${COURSE_ID}`);
    await expect(page.getByRole("heading", { name: "Geometry" })).toBeVisible();
    await expect(page.getByRole("columnheader", { name: "Progress" })).toBeVisible();
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: "Lesson 1 — Points and Lines" })
        .getByText("100%"),
    ).toBeVisible();

    await page
      .getByRole("row")
      .filter({ hasText: "Lesson 2 — Angles" })
      .getByRole("link", { name: "View Lesson" })
      .click();
    await expect(page.getByText("Day 2, Nov 17")).toBeVisible();
    await page.getByRole("link", { name: "Next" }).click();
    await expect(
      page.getByRole("heading", { name: "Lesson 3 — Triangles" }),
    ).toBeVisible();
    await expect(page.getByText("Lesson Progress —")).toBeVisible();
    await expect(page.getByRole("link", { name: "Next" })).toHaveCount(0);
  });
});
