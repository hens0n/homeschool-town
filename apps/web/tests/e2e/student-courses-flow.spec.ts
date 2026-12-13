import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const LESSON_2_ID = "44444444-4444-4444-8444-444444444442";
const INCOMPLETE_TAKING_ID = "55555555-5555-4555-8555-555555555555";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("student courses flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("lists course, opens lessons, opens lesson", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.getByRole("banner").getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/student\/courses$/);
    await expect(page.getByRole("heading", { name: "Courses" })).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry" }),
    ).toBeVisible();
    const lateLessonsLink = page.getByRole("link", {
      name: "2 late lessons",
      exact: true,
    });
    await expect(lateLessonsLink).toBeVisible();
    await expect(lateLessonsLink).toHaveAttribute(
      "href",
      `/student/courses/${COURSE_ID}`,
    );

    await page.getByRole("link", { name: "Details" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/student/courses/${COURSE_ID}$`),
    );
    await expect(page.getByRole("heading", { name: "Geometry" })).toBeVisible();
    await expect(page.getByText("Course Week 2 of 3")).toBeVisible();
    await expect(
      page.locator(`a[href="/gradebook/${COURSE_ID}"]`),
    ).toHaveCount(0);
    const courseGradebook = page.getByRole("link", {
      name: "Course Gradebook",
      exact: true,
    });
    await expect(courseGradebook).toHaveAttribute(
      "href",
      `/student/gradebook/${COURSE_ID}`,
    );
    await courseGradebook.click();
    await expect(page).toHaveURL(
      new RegExp(`/student/gradebook/${COURSE_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Geometry", exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(
      new RegExp(`/student/courses/${COURSE_ID}$`),
    );
    await expect(page.getByRole("heading", { name: "Lessons" })).toBeVisible();

    const resume = page.getByRole("link", { name: "Resume", exact: true });
    await expect(resume).toHaveAttribute(
      "href",
      `/courses/${COURSE_ID}/${LESSON_2_ID}`,
    );
    await resume.click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${COURSE_ID}/${LESSON_2_ID}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Lesson 2 — Angles" }),
    ).toBeVisible();
    const startTask = page.getByRole("link", {
      name: "Start Task",
      exact: true,
    });
    await expect(startTask).toHaveAttribute(
      "href",
      `/assessment/take/${INCOMPLETE_TAKING_ID}`,
    );
    await expect(
      page.getByRole("link", { name: "Start", exact: true }),
    ).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(
      new RegExp(`/student/courses/${COURSE_ID}$`),
    );

    await page
      .getByRole("link", { name: "View Lesson" })
      .and(page.locator(`a[href="/courses/${COURSE_ID}/${LESSON_1_ID}"]`))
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
  });
});
