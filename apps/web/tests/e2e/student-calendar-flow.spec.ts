import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student calendar flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("opens calendar chip and lesson overview", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.getByRole("banner").getByRole("link", { name: "Calendar" }).click();
    await expect(page).toHaveURL(/\/student\/calendar/);

    await page.goto("/student/calendar?view=week&date=2026-11-16");
    await expect(page.getByRole("heading", { name: "Calendar" })).toBeVisible();
    await page.getByLabel("Go to date").fill("2026-11-18");
    await expect(page).toHaveURL(/\/student\/calendar\?view=week&date=2026-11-18/);
    await expect(page.getByText("Week of 2026-11-16")).toBeVisible();
    await page.getByLabel("Go to date").fill("2026-11-16");
    await expect(
      page.getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: "Show Skipped Lessons" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Day", exact: true }).click();
    await expect(page).toHaveURL(/view=day/);
    await page.getByRole("link", { name: "Agenda", exact: true }).click();
    await expect(page).toHaveURL(/view=agenda/);
    await expect(page.getByText("November 2026 Agenda")).toBeVisible();

    await page
      .getByRole("link", {
        name: "Geometry: Lesson 1 — Points and Lines",
      })
      .first()
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${COURSE_ID}/${LESSON_1_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Back to Geometry/ }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Identify points, lines, and planes. Review vocabulary before the quiz.",
      ),
    ).toBeVisible();
  });
});
