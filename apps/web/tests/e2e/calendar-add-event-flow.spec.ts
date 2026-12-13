import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("Calendar Add Event modal", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("parent adds a household event and student adds a personal event", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/calendar?view=week&date=2026-11-16");
    await page.getByRole("button", { name: "Add Event" }).click();

    const dialog = page.getByRole("dialog", { name: "Add New Event" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("Science Museum Field Trip");
    await dialog.getByLabel("Date").fill("2026-11-19");
    await dialog.getByLabel("Assign to").selectOption(STUDENT_ID);
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(page.getByText("Science Museum Field Trip")).toBeVisible();

    // Visible in Agenda view too
    await page.getByRole("link", { name: "Agenda" }).click();
    await expect(page.getByText("Science Museum Field Trip")).toBeVisible();

    // Student sees the assigned event and can add their own
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/student/calendar?view=week&date=2026-11-16");
    await expect(page.getByText("Science Museum Field Trip")).toBeVisible();

    await page.getByRole("button", { name: "Add Event" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Title").fill("Piano Recital");
    await dialog.getByLabel("Date").fill("2026-11-20");
    await dialog.getByRole("button", { name: "Save" }).click();
    await expect(dialog).toHaveCount(0);

    await expect(page.getByText("Piano Recital")).toBeVisible();
  });
});
