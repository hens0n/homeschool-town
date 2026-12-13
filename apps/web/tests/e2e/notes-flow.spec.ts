import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Global Notes and Course Notes tab", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent creates tag, creates/searches/filters/deletes notes on /notes and course Notes tab", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.getByRole("link", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\/notes$/);
    await expect(page.getByText("You don't have any notes")).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();

    // Add a tag
    await page.getByRole("button", { name: "Add" }).click();
    await page.getByLabel("New tag name").fill("Quiz Prep");
    await page.getByRole("button", { name: "Save Tag" }).click();
    await expect(
      page.getByRole("button", { name: "Quiz Prep" }),
    ).toBeVisible();

    // Create a note linked to Geometry + Lesson 1 + Quiz Prep tag
    await page.getByRole("button", { name: "New Note" }).click();
    const dialog = page.getByRole("dialog", { name: "Add New Note" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("Geometry vocab reminder");
    await dialog
      .getByLabel("Text")
      .fill("Review collinear points before the quiz.");
    await dialog.getByLabel("Select a Course").selectOption({
      label: "Geometry",
    });
    await dialog.getByLabel("Select a Lesson").selectOption({
      label: "Lesson 1 — Points and Lines",
    });
    await dialog.getByLabel("Quiz Prep").check();
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByRole("heading", { name: "Geometry vocab reminder" }),
    ).toBeVisible();
    await expect(
      page.getByText("Geometry · Lesson 1 — Points and Lines"),
    ).toBeVisible();

    // Search filters out non-matching notes and matches by keyword
    await page.getByLabel("Search Notes").fill("nonexistent-xyz");
    await expect(page.getByText("You don't have any notes")).toBeVisible();
    await page.getByLabel("Search Notes").fill("collinear");
    await expect(
      page.getByRole("heading", { name: "Geometry vocab reminder" }),
    ).toBeVisible();
    await page.getByLabel("Search Notes").fill("");

    // Course Notes tab shows the Geometry note
    await page.goto("/courses/33333333-3333-4333-8333-333333333333");
    await page.getByRole("tab", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\?tab=notes$/);
    await expect(
      page.getByRole("heading", { name: "Geometry vocab reminder" }),
    ).toBeVisible();

    // Delete note from Course Notes tab
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("You don't have any notes")).toBeVisible();
  });

  test("student views /student/notes and creates a note on course Notes tab", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.getByRole("link", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\/student\/notes$/);
    await expect(page.getByText("You don't have any notes")).toBeVisible();

    await page.goto("/student/courses/33333333-3333-4333-8333-333333333333");
    await page.getByRole("tab", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\?tab=notes$/);
    await expect(page.getByText("You don't have any notes")).toBeVisible();

    await page.getByRole("button", { name: "New Note" }).click();
    const dialog = page.getByRole("dialog", { name: "Add New Note" });
    await dialog.getByLabel("Title").fill("My study note");
    await dialog.getByLabel("Text").fill("Practice angle bisectors.");
    await dialog.getByRole("button", { name: "Save" }).click();

    await expect(
      page.getByRole("heading", { name: "My study note" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Notes" }).click();
    await expect(page).toHaveURL(/\/student\/notes$/);
    await expect(
      page.getByRole("heading", { name: "My study note" }),
    ).toBeVisible();
  });
});
