import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("header alerts badge, panel, and /alerts", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("shows badge count, panel View links, and non-clickable /alerts list", async ({
    page,
  }) => {
    await page.goto("/auth");
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    const alertsButton = page.getByRole("button", { name: /Alerts\s*3/ });
    await expect(alertsButton).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("link", { name: /Assignments\s*1/ }),
    ).toBeVisible();

    await alertsButton.click();
    const panel = page.getByRole("dialog", { name: "Alerts" });
    await expect(panel).toBeVisible();

    const reviewItem = panel.locator("li", {
      hasText: "1 item from Student User ready for review",
    });
    const lateUserItem = panel.locator("li", {
      hasText: "2 late lessons for Student User",
    });
    const lateTwoItem = panel.locator("li", {
      hasText: "1 late lesson for Student Two",
    });

    await expect(reviewItem).toBeVisible();
    await expect(lateUserItem).toBeVisible();
    await expect(lateTwoItem).toBeVisible();

    await reviewItem.getByRole("link", { name: "View →" }).click();
    await expect(page).toHaveURL(
      /\/assignments\?student=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/,
    );

    await page.getByRole("button", { name: /Alerts\s*3/ }).click();
    await page
      .getByRole("dialog", { name: "Alerts" })
      .locator("li", { hasText: "2 late lessons for Student User" })
      .getByRole("link", { name: "View →" })
      .click();
    await expect(page).toHaveURL(
      /\/dashboard\?student=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/,
    );

    await page.getByRole("button", { name: /Alerts\s*3/ }).click();
    await page
      .getByRole("dialog", { name: "Alerts" })
      .getByRole("link", { name: "See All" })
      .click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(
      page.getByRole("heading", { name: "Alerts & Updates" }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", {
        name: "Student User has 1 assignment ready for review.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Student User has 2 late lessons.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Student Two has 1 late lesson.",
      }),
    ).toBeVisible();

    const mainList = page.locator("ul").last();
    await expect(mainList.getByRole("link")).toHaveCount(0);
  });
});
