import { execSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const COURSE2_ID = "33333333-3333-4333-8333-333333333334";
const ANSWERED_TAKING_ID = "11111111-1111-4111-8111-111111111111";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("parent gradebook flow", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows current grade and gradebook tabs", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Gradebook" })
      .click();
    await expect(page).toHaveURL(/\/gradebook$/);
    await expect(
      page.getByRole("heading", { name: "Gradebook", exact: true }),
    ).toBeVisible();

    const geometryCard = page.getByRole("article", {
      name: "Geometry",
      exact: true,
    });
    await expect(geometryCard).toBeVisible();
    await expect(geometryCard).toContainText("Student User");
    await expect(geometryCard.getByText("80% B", { exact: true })).toBeVisible();
    const algebraCard = page.getByRole("article", {
      name: "Algebra",
      exact: true,
    });
    await expect(algebraCard.getByText("—", { exact: true })).toBeVisible();

    await geometryCard.getByRole("link", { name: "View Gradebook" }).click();
    await expect(page).toHaveURL(new RegExp(`/gradebook/${COURSE_ID}$`));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Student User's Gradebook",
    );
    await expect(
      page.getByRole("heading", { name: "Geometry", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Course Grade: 80% B")).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("link", { name: "Export" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("Geometry-Student User.csv");
    const filePath = await download.path();
    const csv = await readFile(filePath, "utf8");
    expect(csv).toContain(
      "Assignment,Status,Points Earned,Possible Points,Percentage,Grade",
    );
    expect(csv).toContain("Geometry Quiz (Graded),Graded,4,5,80,80% B");

    const tabs = page.getByRole("tablist", { name: "Gradebook tabs" });
    await expect(
      tabs.getByRole("tab", { name: "Graded", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    const gradedRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" });
    await expect(gradedRow).toContainText("Nov 16");
    await expect(gradedRow).toContainText("4 / 5 · 80% B");
    await expect(
      gradedRow.getByRole("link", {
        name: "Geometry Quiz (Graded)",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(gradedRow.getByRole("link", { name: "Edit Lesson" })).toHaveCount(0);
    await expect(
      page.getByRole("columnheader", { name: "Possible Points" }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Show Report Periods" }).click();
    const periods = page.getByRole("dialog", { name: "Report Periods" });
    await expect(periods).toContainText(
      "Semester 1 Period Aug 03 2026–Dec 18 2026",
    );
    await expect(periods).toContainText(
      "Semester 2 Period Dec 19 2026–May 14 2027",
    );
    await expect(periods.getByRole("textbox")).toHaveCount(0);
    await periods.getByRole("button", { name: "Close" }).click();
    await expect(periods).toHaveCount(0);
    await expect(gradedRow).toContainText("4 / 5 · 80% B");

    await tabs.getByRole("tab", { name: "Ungraded", exact: true }).click();
    await expect(page).toHaveURL(/tab=ungraded/);
    const answeredBeforeSearch = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(answeredBeforeSearch).toBeVisible();
    await expect(answeredBeforeSearch).toContainText("—");
    await expect(answeredBeforeSearch).toContainText("6");
    await expect(
      page.getByRole("columnheader", { name: "Possible Points" }),
    ).toBeVisible();
    const availableBeforeSearch = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Available)" });
    await expect(availableBeforeSearch).toContainText("Nov 17");
    await expect(availableBeforeSearch).toContainText("3");

    await page.getByLabel("Search").fill("Available");
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Graded", exact: true }).click();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Graded)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Ungraded", exact: true }).click();
    await page.getByLabel("Search").fill("");
    const answeredRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" });
    await expect(answeredRow).toBeVisible();
    await expect(
      answeredRow.getByRole("link", {
        name: "Geometry Quiz (Answered)",
        exact: true,
      }),
    ).toHaveCount(0);
    await answeredRow.getByRole("link", { name: "Edit Lesson" }).click();
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();
    await page.goto(`/gradebook/${COURSE_ID}?tab=ungraded`);

    const availableRow = page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Available)" });
    await availableRow.getByRole("button", { name: "Skip" }).click();
    await expect(availableRow).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Skipped", exact: true }).click();
    await expect(page).toHaveURL(/tab=skipped/);
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Skipped)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Geometry Quiz (Available)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Skip" }),
    ).toHaveCount(0);

    await tabs.getByRole("tab", { name: "Ungraded", exact: true }).click();
    await page
      .getByRole("link", { name: "Review" })
      .and(
        page.locator(`a[href="/assessment/review/${ANSWERED_TAKING_ID}"]`),
      )
      .click();
    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();

    await page.goto(`/gradebook/${COURSE2_ID}`);
    await expect(page.getByText("No Assignments Found")).toBeVisible();
  });

  test("overview heading names the selected student", async ({ page }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page
      .getByRole("banner")
      .getByRole("link", { name: "Gradebook" })
      .click();
    await expect(page).toHaveURL(/\/gradebook$/);
    await expect(
      page.getByRole("heading", { name: "Gradebook", exact: true }),
    ).toBeVisible();

    const filter = page.getByLabel("Student filter");
    await filter.selectOption({ label: "Student User" });
    await expect(
      page.getByRole("heading", {
        name: "Student User's Gradebook",
        exact: true,
      }),
    ).toBeVisible();

    await filter.selectOption({ label: "Student Two" });
    await expect(
      page.getByRole("heading", {
        name: "Student Two's Gradebook",
        exact: true,
      }),
    ).toBeVisible();

    await filter.selectOption({ label: "All Students" });
    await expect(page).toHaveURL(/\/gradebook$/);
    await expect(
      page.getByRole("heading", { name: "Gradebook", exact: true }),
    ).toBeVisible();
  });
});
