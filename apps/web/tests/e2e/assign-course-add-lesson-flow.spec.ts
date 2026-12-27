import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STUDENT_2_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Course → Lessons → School Year Enrollment → Per-Student Dates", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent creates course, adds lessons, creates school year, assigns students, and schedules per-student dates", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 1. Create a new School Year on Profile
    await page.goto("/profile");
    await page.getByRole("button", { name: "Add School Year" }).click();
    const syDialog = page.getByRole("dialog", { name: "Add School Year" });
    await expect(syDialog).toBeVisible();
    await syDialog.getByLabel("Name").fill("2027–2028");
    await syDialog.getByLabel("Start Date").fill("2027-08-16");
    await syDialog.getByLabel("End Date").fill("2028-05-26");
    await syDialog.getByRole("button", { name: "Save School Year" }).click();
    await expect(syDialog).toHaveCount(0);
    await expect(page.getByText("2027–2028")).toBeVisible();

    // 2. Create a Course (no student assignment)
    await page.goto("/courses");
    await page.getByRole("button", { name: "Create Course" }).click();
    const courseDialog = page.getByRole("dialog", { name: "Create Course" });
    await expect(courseDialog).toBeVisible();
    await expect(courseDialog.getByLabel("Student")).toHaveCount(0);
    await courseDialog.getByLabel("Title").fill("World History");
    await courseDialog.getByRole("button", { name: "Create Course" }).click();
    await expect(courseDialog).toHaveCount(0);

    const historyRow = page
      .getByRole("row")
      .filter({ hasText: "World History" });
    await expect(historyRow).toBeVisible();
    await expect(historyRow).toContainText("Unassigned");
    await historyRow.getByRole("link", { name: "Details" }).click();
    await expect(
      page.getByRole("heading", { name: "World History" }),
    ).toBeVisible();

    // 3. Add Lessons to the course (no date field on template lesson)
    await page.getByRole("button", { name: "Add Lesson" }).click();
    const lessonDialog = page.getByRole("dialog", { name: "Add Lesson" });
    await expect(lessonDialog).toBeVisible();
    await expect(lessonDialog.getByLabel("Date")).toHaveCount(0);
    await lessonDialog.getByLabel("Title").fill("Lesson 1 — Ancient Empires");
    await lessonDialog
      .getByLabel("Lesson Details")
      .fill("Read chapter 1 and map Mesopotamia.");
    await lessonDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(lessonDialog).toHaveCount(0);

    await page.getByRole("button", { name: "Add Lesson" }).click();
    await lessonDialog.getByLabel("Title").fill("Lesson 2 — Classical Greece");
    await lessonDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(lessonDialog).toHaveCount(0);

    await expect(
      page.getByRole("row").filter({ hasText: "Lesson 1 — Ancient Empires" }),
    ).toBeVisible();
    await expect(
      page.getByRole("row").filter({ hasText: "Lesson 2 — Classical Greece" }),
    ).toBeVisible();

    // 4. Assign the course to Student User for 2027–2028, and Student Two for 2026–2027
    await page.getByRole("button", { name: "Assign to Student" }).click();
    const enrollDialog = page.getByRole("dialog", {
      name: "Assign to Student",
    });
    await enrollDialog.getByLabel("Student").selectOption(STUDENT_ID);
    await enrollDialog
      .getByLabel("School Year")
      .selectOption({ label: "2027–2028" });
    await enrollDialog.getByRole("button", { name: "Assign Student" }).click();
    await expect(enrollDialog).toHaveCount(0);

    await page.getByRole("button", { name: "Assign to Student" }).click();
    await enrollDialog.getByLabel("Student").selectOption(STUDENT_2_ID);
    await enrollDialog
      .getByLabel("School Year")
      .selectOption({ label: "2026–2027 (Active)" });
    await enrollDialog.getByRole("button", { name: "Assign Student" }).click();
    await expect(enrollDialog).toHaveCount(0);

    // 5. Schedule dates specifically for Student User (2027–2028)
    const student1Enrollment = page
      .getByRole("listitem")
      .filter({ hasText: "Student User" })
      .filter({ hasText: "2027–2028" });
    await student1Enrollment
      .getByRole("link", { name: "Schedule Dates" })
      .click();
    await expect(
      page.getByText("Student: Student User · School Year: 2027–2028"),
    ).toBeVisible();

    // Start date defaults to school year start date (2027-08-16)
    await expect(page.getByLabel("Start Date")).toHaveValue("2027-08-16");
    await page.getByRole("button", { name: "Auto-Schedule Weekdays" }).click();
    await page.getByRole("button", { name: "Save & Reschedule" }).click();
    await expect(page.getByText("Course plan saved.")).toBeVisible();

    await expect(
      page.getByLabel("Due date for Lesson 1 — Ancient Empires"),
    ).toHaveValue("2027-08-16");
    await expect(
      page.getByLabel("Due date for Lesson 2 — Classical Greece"),
    ).toHaveValue("2027-08-17");

    // 6. Switch to Student Two (2026–2027) — their dates remain independent (unscheduled)
    await page
      .getByRole("tab", { name: "Student Two (2026–2027)" })
      .click();
    await expect(
      page.getByText("Student: Student Two · School Year: 2026–2027"),
    ).toBeVisible();
    await expect(
      page.getByLabel("Due date for Lesson 1 — Ancient Empires"),
    ).toHaveValue("");
  });
});
