import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("High School Transcript — Activities, Community Service & Honors", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent logs activities, verifies and curates, adds honors, sets service goal, and prints transcript & service log", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 1. Navigate to Logs -> Extracurriculars & Service tab
    await page.goto(`/logs?student=${STUDENT_ID}&tab=activities`);

    // Log first volunteer session (verified)
    await page.getByPlaceholder("Activity (e.g., Food bank volunteering)").fill("Food Bank Sorting");
    await page.getByLabel("Category").selectOption("volunteer");
    await page.getByPlaceholder("Organization (e.g., Oak Ridge Food Bank)").fill("Oak Ridge Food Bank");
    await page.getByPlaceholder("Role / Position (e.g., Lead Volunteer)").fill("Volunteer");
    await page.getByLabel("Grade Level").selectOption("9");
    await page.locator('input[type="date"]').fill("2026-09-15");
    await page.getByPlaceholder("Hours").fill("4");
    await page.getByPlaceholder("Supervisor name (optional)").fill("Jane Doe");
    await page.getByPlaceholder("Supervisor email / phone (optional)").fill("jane@foodbank.org");
    await page.getByLabel("Verified by parent/supervisor").check();
    await page.getByRole("button", { name: "Add Activity" }).click();
    await expect(page.getByText("Food Bank Sorting")).toBeVisible();
    await expect(page.getByText("Verified", { exact: true })).toBeVisible();

    // Log second session for the same activity/org in 10th grade with updated role (unverified -> verify via button)
    await page.getByPlaceholder("Activity (e.g., Food bank volunteering)").fill("Food Bank Sorting");
    await page.getByLabel("Category").selectOption("volunteer");
    await page.getByPlaceholder("Organization (e.g., Oak Ridge Food Bank)").fill("Oak Ridge Food Bank");
    await page.getByPlaceholder("Role / Position (e.g., Lead Volunteer)").fill("Shift Lead");
    await page.getByLabel("Grade Level").selectOption("10");
    await page.locator('input[type="date"]').fill("2026-12-10");
    await page.getByPlaceholder("Hours").fill("6.5");
    await page.getByPlaceholder("Supervisor name (optional)").fill("Jane Doe");
    await page.getByPlaceholder("Supervisor email / phone (optional)").fill("jane@foodbank.org");
    await page.getByLabel("Verified by parent/supervisor").uncheck();
    await page.getByRole("button", { name: "Add Activity" }).click();
    await expect(page.getByText("Shift Lead")).toBeVisible();

    // Log a casual volunteer entry and hide it from transcript
    await page.getByPlaceholder("Activity (e.g., Food bank volunteering)").fill("Neighbor Leaf Raking");
    await page.getByLabel("Category").selectOption("volunteer");
    await page.getByPlaceholder("Hours").fill("3");
    await page.getByRole("button", { name: "Add Activity" }).click();
    await expect(page.getByText("Neighbor Leaf Raking")).toBeVisible();
    const leafRow = page.locator("div.flex.flex-wrap.items-center.justify-between", {
      hasText: "Neighbor Leaf Raking",
    }).first();
    await leafRow.getByRole("button", { name: "Hide" }).click();
    await expect(page.getByText("Hidden from transcript")).toBeVisible();

    // Log an extracurricular club entry
    await page.getByPlaceholder("Activity (e.g., Food bank volunteering)").fill("Youth Symphony");
    await page.getByLabel("Category").selectOption("arts");
    await page.getByPlaceholder("Organization (e.g., Oak Ridge Food Bank)").fill("City Youth Orchestra");
    await page.getByPlaceholder("Role / Position (e.g., Lead Volunteer)").fill("First Violin");
    await page.getByLabel("Grade Level").selectOption("10");
    await page.getByPlaceholder("Hours").fill("24");
    await page.getByRole("button", { name: "Add Activity" }).click();
    await expect(page.getByText("Youth Symphony")).toBeVisible();

    // Edit the Shift Lead row to verify editing persists
    const shiftLeadRow = page.locator("div.flex.flex-wrap.items-center.justify-between", {
      hasText: "Shift Lead",
    }).first();
    await shiftLeadRow.getByRole("button", { name: "Edit" }).click();
    await page.getByPlaceholder("Notes (duties, achievements)").fill("Coordinated 8 student volunteers");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Coordinated 8 student volunteers")).toBeVisible();

    // Verify CSV export endpoint works and contains rolled-in columns
    const csvRes = await page.request.get(
      `/logs/service-export?student=${STUDENT_ID}&scope=volunteer`,
    );
    expect(csvRes.status()).toBe(200);
    expect(csvRes.headers()["content-type"]).toContain("text/csv");
    const csvBody = await csvRes.text();
    expect(csvBody).toContain("Organization,Role,Grade,Hours,Verified,Supervisor");
    expect(csvBody).toContain("Oak Ridge Food Bank");
    expect(csvBody).toContain("jane@foodbank.org");

    // 2. Add an Honor / Award
    await page.getByRole("button", { name: /Honors & Awards/ }).click();
    await page.getByPlaceholder("Title (e.g., National Merit Scholar, Eagle Scout)").fill("AP Scholar with Honor");
    await page.getByPlaceholder("Issuing Organization (e.g., College Board)").fill("College Board");
    await page.getByLabel("Recognition Level").selectOption("national");
    await page.getByLabel("Grade Level").selectOption("10");
    await page.getByRole("button", { name: "Add Award" }).click();
    await expect(page.getByText("AP Scholar with Honor")).toBeVisible();
    await expect(page.locator("span").filter({ hasText: /^National$/ })).toBeVisible();

    // 3. Open High School Planner -> Milestones tab -> set Service Goal (40 hrs)
    await page.goto(`/planner?student=${STUDENT_ID}`);
    await page.getByRole("button", { name: /Milestones/ }).click();
    await page.getByLabel("Graduation Service Goal (hours)").fill("40");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Saved community service hours goal.")).toBeVisible();
    await expect(page.getByRole("link", { name: "13.5h / 40h" })).toBeVisible();
    await expect(page.locator("section").getByText("4h verified")).toBeVisible();

    // 4. Open 4-Year Transcript and verify rolled-up sections & curation
    await page.getByRole("link", { name: "4-Year Transcript" }).click();
    await expect(page).toHaveURL(/\/profile\/transcript\?.*mode=planner/);
    const transcript = page.locator("#printTarget");
    await expect(transcript.getByRole("heading", { name: "Community Service" })).toBeVisible();
    await expect(transcript.getByText("Food Bank Sorting")).toBeVisible();
    await expect(transcript.getByText("Oak Ridge Food Bank")).toBeVisible();
    await expect(transcript.getByText("Shift Lead")).toBeVisible();
    await expect(transcript.getByText("9–10")).toBeVisible();
    await expect(transcript.getByText("10.5h")).toBeVisible();
    await expect(transcript.getByText("40.0h goal")).toBeVisible();
    // Hidden entry must NOT appear on transcript
    await expect(transcript.getByText("Neighbor Leaf Raking")).toHaveCount(0);
    await expect(transcript.getByRole("heading", { name: "Extracurricular Activities" })).toBeVisible();
    await expect(transcript.getByText("Youth Symphony")).toBeVisible();
    await expect(transcript.getByRole("heading", { name: "Honors, Awards & Recognition" })).toBeVisible();
    await expect(transcript.getByText("AP Scholar with Honor")).toBeVisible();

    // 5. Open Printable Service Verification Log
    await page.getByRole("link", { name: "Service Verification Log" }).click();
    await expect(page).toHaveURL(/\/profile\/transcript\/service-log/);
    const serviceLog = page.locator("#printTarget");
    await expect(serviceLog.getByText("Official Community Service Verification Log")).toBeVisible();
    await expect(serviceLog.getByText("jane@foodbank.org")).toHaveCount(2);
    await expect(serviceLog.getByText("Student Signature")).toBeVisible();
    await expect(serviceLog.getByText("Parent / Administrator Signature")).toBeVisible();

    // 6. Confirm student cannot see parent Verify / Hide toggles or Printable Service Log link
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/logs?tab=activities");
    await expect(page.getByText("Food Bank Sorting")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Verify" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Unverify" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Printable Service Log" })).toHaveCount(0);
  });
});
