import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_2_ID = "44444444-4444-4444-8444-444444444442";
const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("third 10-slice batch flows", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("status/offline, FAQ view + video modal, note alerts + export, co-op/AHE, profile edit + sync, wizard, student reorder, lesson bulk actions, report periods, and student grade visibility", async ({
    page,
  }) => {
    // Slice 10: Public System Status & Offline pages
    await page.goto("/auth");
    await page.getByRole("link", { name: "System Status" }).click();
    await expect(page).toHaveURL(/\/status$/);
    await expect(page.getByText("All Systems Operational")).toBeVisible();

    await page.goto("/offline");
    await expect(
      page.getByRole("heading", { name: "You are offline" }),
    ).toBeVisible();

    // Sign in as parent
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Slice 1: FAQ detail view & Walkthrough Video modal
    await page.goto("/support");
    await page
      .getByRole("link", { name: "How to grant a student a retake" })
      .click();
    await expect(page).toHaveURL(/\/support\/faqview\?id=grant-retake/);
    await expect(
      page.getByRole("heading", { name: "How to grant a student a retake" }),
    ).toBeVisible();

    await page.goto("/support/faqvids");
    await page.getByPlaceholder("Search videos").fill("Calendar");
    await page.getByRole("button", { name: "Watch Video" }).first().click();
    const videoDialog = page.getByRole("dialog", {
      name: "Calendar & Reschedule Tools",
    });
    await expect(videoDialog).toBeVisible();
    await videoDialog.getByRole("button", { name: "Pause" }).click();
    await expect(videoDialog.getByRole("button", { name: "Play" })).toBeVisible();
    await videoDialog.getByRole("button", { name: "Close" }).click();

    // Slice 2: Notes Enable Alert + Mark Read + Export CSV
    await page.goto("/notes");
    await page.getByRole("button", { name: "New Note" }).click();
    const noteDialog = page.getByRole("dialog", { name: "Add New Note" });
    await noteDialog.getByLabel("Title").fill("Alert Test Note");
    await noteDialog.getByLabel("Text").fill("Important reminder");
    await noteDialog.getByLabel("Enable Alert").check();
    await noteDialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("1 unread note alert")).toBeVisible();
    await page.getByRole("button", { name: "Mark Alert Read" }).click();
    await expect(page.getByText("1 unread note alert")).toHaveCount(0);

    const exportResp = await page.request.get("/notes/export");
    expect(exportResp.status()).toBe(200);
    const exportCsv = await exportResp.text();
    expect(exportCsv).toContain("Alert Test Note");

    // Slice 3: Student Profile Co-op Link & Accreditation Status + Hide Grades for Slice 6
    await page.goto(`/profile/student/${STUDENT_ID}`);
    const linkBtn = page.getByRole("button", { name: "Link", exact: true });
    await expect(linkBtn).toBeDisabled();
    await page.getByLabel("School / Co-op Code").fill("COOP-2026");
    await expect(linkBtn).toBeEnabled();
    await linkBtn.click();
    await expect(
      page.getByText("Co-op Portal (COOP-2026)", { exact: true }),
    ).toBeVisible();

    await page.getByLabel("Enrolled in accreditation program").check();
    await page.getByRole("button", { name: "Request Grade Review" }).click();
    await expect(
      page.getByText("Accreditation grade review requested."),
    ).toBeVisible();

    // Turn off allowSeeGrades for Slice 6 verification later
    await page.getByLabel("Allow See Grades").uncheck();
    await page.getByRole("button", { name: "Save Student Settings" }).click();
    await expect(page.getByText(/saved/i)).toBeVisible();

    // Slice 4 & 8: Parent Profile Edit Personal Info, Load Recent Purchases, Reorder Students
    await page.goto("/profile");
    await page.getByRole("button", { name: "Edit Personal Info" }).click();
    const infoDialog = page.getByRole("dialog", { name: "Edit Personal Info" });
    await infoDialog.getByLabel("Name").fill("Parent User Renamed");
    await infoDialog.getByRole("button", { name: "Save" }).click();
    await expect(infoDialog).toHaveCount(0);
    await expect(page.getByText("Parent User Renamed").first()).toBeVisible();

    await page
      .getByRole("button", { name: "Load recent purchases into your account" })
      .click();
    await expect(page.getByText("Recent purchases synced.")).toBeVisible();

    await page.getByRole("button", { name: /Move .* down/i }).first().click();

    // Slice 5: Setup Wizard
    await page.goto("/wizard");
    await expect(
      page.getByRole("heading", { name: "Household Setup Wizard" }),
    ).toBeVisible();
    await page.getByLabel("School Year").fill("2026–2027");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("button", { name: "Finish Setup" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Slice 7: Lesson Bulk Skip / Unskip & Mark All Complete
    await page.goto(`/courses/${COURSE_ID}/${LESSON_2_ID}`);
    await page.getByRole("button", { name: "Skip Lesson" }).click();
    await expect(
      page.getByRole("button", { name: "Unskip Lesson" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Unskip Lesson" }).click();
    await expect(
      page.getByRole("button", { name: "Mark All Complete" }),
    ).toBeVisible();

    // Slice 9: Gradebook Custom Report Period & Period Filter
    await page.goto(`/gradebook/${COURSE_ID}`);
    await page.getByRole("button", { name: "Show Report Periods" }).click();
    const periodDialog = page.getByRole("dialog", { name: "Report Periods" });
    await periodDialog.getByLabel("Period Name").fill("Quarter 1");
    await periodDialog.getByLabel("Period Start Date").fill("2026-11-01");
    await periodDialog.getByLabel("Period End Date").fill("2026-11-30");
    await periodDialog.getByRole("button", { name: "Add Period" }).click();
    await expect(periodDialog.getByText("Quarter 1")).toBeVisible();
    await periodDialog
      .locator("li", { hasText: "Quarter 1" })
      .getByRole("link", { name: "Filter" })
      .click();
    await expect(page).toHaveURL(/period=/);
    await page.getByRole("link", { name: "Clear Period Filter" }).click();
    await expect(page).not.toHaveURL(/period=/);

    // Slice 6 & 8 (Student): Grades hidden when allowSeeGrades is false, and late lessons filter on /student/courses
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/student/gradebook");
    await expect(
      page.getByText("Grades are currently hidden by your parent."),
    ).toBeVisible();

    await page.goto("/student/courses");
    const lateLink = page.locator('a[href="/student/courses?filter=late"]');
    await expect(lateLink).toBeVisible();
    await lateLink.click();
    await expect(page).toHaveURL(/filter=late/);
    await page.getByRole("link", { name: "Show All Courses" }).click();
    await expect(page).toHaveURL(/\/student\/courses$/);
  });
});
