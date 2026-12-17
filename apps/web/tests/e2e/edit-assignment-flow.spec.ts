import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const LESSON_2_ID = "44444444-4444-4444-8444-444444444442";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Edit Assignment modal", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent edits all assignment fields, toggles report periods, bulk-updates completed dates, and moves lessons", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    await expect(
      page.getByRole("heading", { name: "Lesson 1 — Points and Lines" }),
    ).toBeVisible();

    // 1. Open Edit Assignment for a completed/graded assignment
    await page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Graded)" })
      .getByRole("button", { name: "Edit" })
      .click();

    const dialog = page.getByRole("dialog", { name: "Edit Assignment" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Save" })).toBeDisabled();

    // Toggle Show Report Periods inside the modal
    await dialog.getByRole("button", { name: "Show Report Periods" }).click();
    await expect(
      dialog.getByText(/Semester 1 Period/i),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Hide Report Periods" }).click();

    // Edit title, gradebook title, order (move to top), expected time, and completed date + bulk update
    await dialog
      .getByLabel("Assignment", { exact: true })
      .fill("Geometry Quiz 1 (Edited)");
    await dialog
      .getByLabel("Assignment Gradebook Title")
      .fill("Geo Quiz 1 — GB");
    await dialog.getByLabel("Assignment Order").fill("1");
    await dialog.getByLabel("Expected Time Minutes").fill("13");
    await dialog.getByLabel("Expected Time Seconds").fill("20");
    await dialog.getByLabel("Completed Date").fill("2026-11-20");
    await dialog
      .getByLabel("Update dates for all completed assignments in this lesson")
      .check();

    await expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    // Verify updated title & expected duration on the lesson page
    await expect(
      page.getByRole("cell", { name: /Geometry Quiz 1 \(Edited\)/ }),
    ).toBeVisible();
    await expect(page.getByText("(13m 20s)")).toBeVisible();

    // Verify sibling completed assignment ("Geometry Quiz (Answered)") received the bulk-updated Completed Date,
    // and move its order to 5 so Geometry Quiz 1 (order 1) deterministically sorts first
    await page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" })
      .getByRole("button", { name: "Edit" })
      .click();
    const siblingDialog = page.getByRole("dialog", { name: "Edit Assignment" });
    await expect(siblingDialog.getByLabel("Completed Date")).toHaveValue(
      "2026-11-20",
    );
    await siblingDialog.getByLabel("Assignment Order").fill("5");
    await siblingDialog.getByRole("button", { name: "Save" }).click();
    await expect(siblingDialog).toHaveCount(0);
    await expect(page.locator("tbody tr").first()).toContainText(
      "Geometry Quiz 1 (Edited)",
    );
    await expect(page.locator("tbody tr").last()).toContainText(
      "Geometry Quiz (Answered)",
    );

    // Verify Gradebook shows the Assignment Gradebook Title
    await page.goto(`/gradebook/${COURSE_ID}`);
    await expect(
      page.getByRole("cell", { name: "Geo Quiz 1 — GB" }),
    ).toBeVisible();

    // 2. Verify incomplete assignment disables Completed Date with helper hint, and supports moving Lesson
    await page.goto(`/courses/${COURSE_ID}/${LESSON_2_ID}`);
    await page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Available)" })
      .getByRole("button", { name: "Edit" })
      .click();
    const incompleteDialog = page.getByRole("dialog", {
      name: "Edit Assignment",
    });
    await expect(
      incompleteDialog.getByLabel("Completed Date"),
    ).toBeDisabled();
    await expect(
      incompleteDialog.getByText("Complete assignment to set date"),
    ).toBeVisible();
    await expect(
      incompleteDialog.getByLabel(
        "Update dates for all completed assignments in this lesson",
      ),
    ).toBeDisabled();

    // Move assignment from Lesson 2 to Lesson 1
    await incompleteDialog
      .getByLabel("Lesson", { exact: true })
      .selectOption(LESSON_1_ID);
    await incompleteDialog.getByRole("button", { name: "Save" }).click();
    await expect(incompleteDialog).toHaveCount(0);
    await expect(
      page.getByRole("cell", { name: "Geometry Quiz (Available)" }),
    ).toHaveCount(0);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    await expect(
      page.getByRole("cell", { name: "Geometry Quiz (Available)" }),
    ).toBeVisible();
  });
});
