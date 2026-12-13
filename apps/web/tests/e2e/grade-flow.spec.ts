import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

/** Seed fixture taking IDs — keep in sync with `src/db/seed.ts`. */
const ANSWERED_TAKING_ID = "11111111-1111-4111-8111-111111111111";
const SKIPPED_TAKING_ID = "22222222-2222-4222-8222-222222222222";

const APP_ROOT = path.resolve(__dirname, "../..");

function seedFixtures() {
  execSync("npx tsx src/db/seed.ts", {
    cwd: APP_ROOT,
    stdio: "inherit",
    env: { ...process.env },
  });
}

test.describe("parent grade assessment cancel", () => {
  test.beforeAll(() => {
    seedFixtures();
  });

  test("Cancel returns to Assignments without writing grades", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto(`/assessment/review/${ANSWERED_TAKING_ID}`);
    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();

    const firstPoints = page.getByRole("spinbutton").first();
    const original = await firstPoints.inputValue();
    await firstPoints.fill("0");

    await page.getByRole("link", { name: "Cancel", exact: true }).click();
    await expect(page).toHaveURL(/\/assignments/);

    await page.goto("/assignments");
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: "Geometry Quiz (Answered)" }),
    ).toBeVisible();

    await page.goto(`/assessment/review/${ANSWERED_TAKING_ID}`);
    await expect(page.getByRole("spinbutton").first()).toHaveValue(original);
  });
});

test.describe("parent grade assessment flow", () => {
  test.beforeAll(() => {
    seedFixtures();
  });

  test("grades answered assessment and reviews skipped empty fixture", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    await page.goto("/assignments");
    await expect(
      page.getByRole("heading", { name: "Assignments" }),
    ).toBeVisible();

    const readyCountBefore = await page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" })
      .count();
    expect(readyCountBefore).toBeGreaterThan(0);

    await page
      .getByRole("link", { name: "Review" })
      .and(page.locator(`a[href="/assessment/review/${ANSWERED_TAKING_ID}"]`))
      .click();

    await expect(
      page.getByRole("heading", { name: "Grade Assessment" }),
    ).toBeVisible();
    await expect(page.getByText("Incorrect Answers Only")).toBeVisible();

    await page.getByRole("button", { name: "Submit Grade" }).click();
    await expect(page).toHaveURL(/\/assignments\?tab=completed/);

    await page.goto("/assignments");
    const readyCountAfter = await page
      .getByRole("row")
      .filter({ hasText: "Geometry Quiz (Answered)" })
      .count();
    expect(readyCountAfter).toBeLessThan(readyCountBefore);

    await page.getByRole("tab", { name: "Skipped" }).click();
    await page
      .getByRole("link", { name: "Review" })
      .and(page.locator(`a[href="/assessment/review/${SKIPPED_TAKING_ID}"]`))
      .click();

    await expect(
      page.getByText("No answers were submitted for this assessment."),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: "Gradebook", exact: true })
        .and(page.locator('a[href^="/gradebook/"]')),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Print" })).toBeVisible();
    await expect(page.locator("#printTarget")).toBeVisible();

    await page.getByRole("link", { name: "Cancel", exact: true }).click();
    await expect(page).toHaveURL(/\/assignments/);
  });
});
