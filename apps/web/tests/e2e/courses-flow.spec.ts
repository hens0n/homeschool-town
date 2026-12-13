import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const LESSON_2_ID = "44444444-4444-4444-8444-444444444442";
const ANSWERED_TAKING_ID = "11111111-1111-4111-8111-111111111111";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("parent courses flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("lists course, opens lesson overview and grade link", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("banner").getByRole("link", { name: "Courses" }).click();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByRole("heading", { name: "Courses" })).toBeVisible();
    const geometryRow = page.getByRole("row").filter({ hasText: "Geometry" });
    await expect(geometryRow).toBeVisible();
    await expect(
      geometryRow.getByRole("cell", { name: "Student User" }),
    ).toBeVisible();

    await geometryRow.getByRole("link", { name: "Details" }).click();
    await expect(page).toHaveURL(new RegExp(`/courses/${COURSE_ID}$`));
    await expect(page.getByRole("heading", { name: "Geometry" })).toBeVisible();
    await expect(page.getByText("Course Week 2 of 3")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Course Gradebook", exact: true }),
    ).toHaveCount(0);
    const gradebook = page
      .getByRole("link", { name: "Gradebook", exact: true })
      .and(page.locator(`a[href="/gradebook/${COURSE_ID}"]`));
    await expect(gradebook).toBeVisible();
    await gradebook.click();
    await expect(page).toHaveURL(new RegExp(`/gradebook/${COURSE_ID}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Student User's Gradebook",
    );
    await expect(
      page.getByRole("heading", { name: "Geometry", exact: true }),
    ).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/courses/${COURSE_ID}$`));
    await expect(page.getByRole("heading", { name: "Lessons" })).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();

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
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/courses/${COURSE_ID}$`));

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

    await expect(
      page.getByRole("heading", { name: "Overview" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Identify points, lines, and planes. Review vocabulary before the quiz.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Assignments" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toBeVisible();

    await page
      .getByRole("link", { name: "Review" })
      .and(
        page.locator(`a[href="/assessment/review/${ANSWERED_TAKING_ID}"]`),
      )
      .click();
    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();
  });
});
