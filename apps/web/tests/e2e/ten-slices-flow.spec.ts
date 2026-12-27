import { execSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const COURSE_ID = "33333333-3333-4333-8333-333333333333";
const LESSON_1_ID = "44444444-4444-4444-8444-444444444441";
const STUDENT_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const APP_ROOT = path.resolve(__dirname, "../..");

test.describe("10-slice parent & student flows", () => {
  test.beforeAll(() => {
    execSync("npx tsx src/db/seed.ts", {
      cwd: APP_ROOT,
      stdio: "inherit",
      env: { ...process.env },
    });
  });

  test("course settings, assignment edit/delete, lesson notes, delete lesson, event edit/delete, student edit, support, library, and auth signup/forgot", async ({
    page,
  }) => {
    // Slice 10: Forgot Password modal on /auth
    await page.goto("/auth");
    await page.getByRole("button", { name: "Forgot Password" }).click();
    const forgotDialog = page.getByRole("dialog", { name: "Login Help" });
    await expect(forgotDialog).toBeVisible();
    await forgotDialog.getByLabel("Email").fill("parent@example.com");
    await forgotDialog
      .getByRole("button", { name: "Send Reset Email" })
      .click();
    await expect(
      forgotDialog.getByText(/password reset instructions have been sent/i),
    ).toBeVisible();
    await forgotDialog.getByRole("button", { name: "Close" }).click();

    // Sign in as parent
    await page.getByLabel("Email").fill("parent@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Slice 1: Course Settings modal on /courses/[courseId]
    await page.goto(`/courses/${COURSE_ID}`);
    await page.getByRole("button", { name: "Settings" }).click();
    const settingsDialog = page.getByRole("dialog", {
      name: "Course Settings",
    });
    await expect(settingsDialog).toBeVisible();
    await settingsDialog.getByLabel("Display Name").fill("Geometry Honors");
    await settingsDialog.getByRole("button", { name: "Save Course" }).click();
    await expect(settingsDialog).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Geometry Honors" }),
    ).toBeVisible();

    // Slice 2 & 3 & 5: Add a lesson, add an assignment, edit & delete assignment, add lesson note, delete lesson
    await page.getByRole("button", { name: "Add Lesson" }).click();
    const addLessonDialog = page.getByRole("dialog", { name: "Add Lesson" });
    await addLessonDialog.getByLabel("Title").fill("Temp Lesson 99");
    await addLessonDialog.getByLabel("Date").fill("2026-11-25");
    await addLessonDialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(addLessonDialog).toHaveCount(0);

    await page
      .getByRole("row")
      .filter({ hasText: "Temp Lesson 99" })
      .getByRole("link", { name: "View Lesson" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Temp Lesson 99" }),
    ).toBeVisible();

    // Add assignment -> Edit -> Delete
    await page.getByRole("button", { name: "Add Assignment" }).click();
    const addAssnDialog = page.getByRole("dialog", { name: "Add Assignment" });
    await addAssnDialog.getByLabel("Title").fill("Worksheet A");
    await addAssnDialog.getByRole("button", { name: "Save" }).click();
    await expect(addAssnDialog).toHaveCount(0);
    await expect(page.getByText("Worksheet A")).toBeVisible();

    await page
      .getByRole("row")
      .filter({ hasText: "Worksheet A" })
      .getByRole("button", { name: "Edit" })
      .click();
    const editAssnDialog = page.getByRole("dialog", {
      name: "Edit Assignment",
    });
    await expect(
      editAssnDialog.getByRole("button", { name: "Save" }),
    ).toBeDisabled();
    await editAssnDialog
      .getByLabel("Assignment", { exact: true })
      .fill("Worksheet B");
    await expect(
      editAssnDialog.getByRole("button", { name: "Save" }),
    ).toBeEnabled();
    await editAssnDialog.getByRole("button", { name: "Save" }).click();
    await expect(editAssnDialog).toHaveCount(0);
    await expect(page.getByText("Worksheet B")).toBeVisible();

    await page
      .getByRole("row")
      .filter({ hasText: "Worksheet B" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByText("Worksheet B")).toHaveCount(0);

    // Slice 5: Lesson Notes tab
    await page
      .getByRole("tablist", { name: "Lesson sections" })
      .getByRole("tab", { name: "Notes" })
      .click();
    await expect(page).toHaveURL(/tab=notes/);
    await page.getByRole("button", { name: "New Note" }).click();
    const noteDialog = page.getByRole("dialog", { name: "Add New Note" });
    await noteDialog.getByLabel("Title").fill("Temp Lesson Reminder");
    await noteDialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Temp Lesson Reminder")).toBeVisible();

    // Slice 3: Delete Lesson
    await page.getByRole("button", { name: "Delete Lesson" }).click();
    const delLessonDialog = page.getByRole("dialog", { name: "Delete Lesson" });
    await delLessonDialog.getByRole("button", { name: "Delete" }).click();
    await expect(page).toHaveURL(new RegExp(`/courses/${COURSE_ID}$`));
    await expect(page.getByText("Temp Lesson 99")).toHaveCount(0);

    // Slice 4 setup: Add a Task assignment on Lesson 1 so student can check it off
    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    await page.getByRole("button", { name: "Add Assignment" }).click();
    const taskDialog = page.getByRole("dialog", { name: "Add Assignment" });
    await taskDialog.getByLabel("Title").fill("Reading Checklist Task");
    await taskDialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Reading Checklist Task")).toBeVisible();

    // Slice 6: Calendar Add -> Edit -> Delete Event
    await page.goto("/calendar?view=week&date=2026-11-16");
    await page.getByRole("button", { name: "Add Event" }).click();
    const addEventDialog = page.getByRole("dialog", { name: "Add New Event" });
    await addEventDialog.getByLabel("Title").fill("Co-op Meetup");
    await addEventDialog.getByLabel("Date").fill("2026-11-19");
    await addEventDialog.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("button", { name: "Co-op Meetup" })).toBeVisible();

    await page.getByRole("button", { name: "Co-op Meetup" }).click();
    const editEventDialog = page.getByRole("dialog", { name: "Edit Event" });
    await editEventDialog.getByLabel("Title").fill("Co-op Science Fair");
    await editEventDialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("button", { name: "Co-op Science Fair" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Co-op Science Fair" }).click();
    await page
      .getByRole("dialog", { name: "Edit Event" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(
      page.getByRole("button", { name: "Co-op Science Fair" }),
    ).toHaveCount(0);

    // Slice 7: Edit Student Profile
    await page.goto(`/profile/student/${STUDENT_ID}`);
    await page.getByRole("button", { name: "Edit Student" }).click();
    const editStudentDialog = page.getByRole("dialog", {
      name: "Edit Student",
    });
    await editStudentDialog.getByLabel("Name").fill("Student User Updated");
    await editStudentDialog.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("heading", { name: "Student User Updated" }),
    ).toBeVisible();

    // Slice 8: Help & Support, FAQs, Videos, Ticket
    await page.goto("/support");
    await expect(
      page.getByRole("heading", { name: "Help & Support" }),
    ).toBeVisible();
    await page.getByLabel("Subject").fill("Need help with planner");
    await page.getByLabel("Description").fill("Testing help ticket form");
    await page.getByRole("button", { name: "Submit Ticket" }).click();
    await expect(page.getByText(/Support ticket TKT-/)).toBeVisible();
    await page.getByRole("link", { name: "See All FAQs" }).click();
    await expect(
      page.getByRole("heading", { name: "Knowledge Base FAQs" }),
    ).toBeVisible();
    await page.goto("/support/faqvids");
    await expect(
      page.getByRole("heading", { name: "All Walkthrough Videos" }),
    ).toBeVisible();

    // Slice 9: Library Catalog (Parent sees tabs + Details modal)
    await page.goto("/etextbooks");
    await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();
    await page
      .getByRole("tablist", { name: "Library categories" })
      .getByRole("tab", { name: "Teacher Editions" })
      .click();
    await expect(
      page.getByRole("article", { name: "Geometry Teacher Edition" }),
    ).toBeVisible();
    await page
      .getByRole("article", { name: "Geometry Teacher Edition" })
      .getByRole("button", { name: "Details" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Geometry Teacher Edition" }),
    ).toBeVisible();
    await page
      .getByRole("dialog", { name: "Geometry Teacher Edition" })
      .getByRole("button", { name: "Close" })
      .click();

    // Slice 4 & Slice 9 (Student): Check off task on lesson + My Library assigned-only
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByLabel("Email").fill("student@example.com");
    await page.getByLabel("Password").fill("student123");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto(`/courses/${COURSE_ID}/${LESSON_1_ID}`);
    const check = page.getByRole("checkbox", {
      name: "Mark Reading Checklist Task complete",
    });
    await expect(check).not.toBeChecked();
    await check.click();
    await expect(check).toBeChecked();

    await page.goto("/etextbooks");
    await expect(
      page.getByRole("heading", { name: "My Library" }),
    ).toBeVisible();
    await expect(
      page.getByRole("article", { name: "Geometry Teacher Edition" }),
    ).toHaveCount(0);

    // Slice 10: Create Account registers new parent and lands on /dashboard
    await page.getByRole("button", { name: "Log out" }).click();
    await expect(page).toHaveURL(/\/auth/);
    await page.getByRole("button", { name: "Create Account" }).click();
    const signupDialog = page.getByRole("dialog", { name: "Create Account" });
    const uniqueEmail = `newparent-${Date.now()}@example.com`;
    await signupDialog.getByLabel("First Name").fill("Jane");
    await signupDialog.getByLabel("Last Name").fill("Doe");
    await signupDialog.getByLabel("Email").fill(uniqueEmail);
    await signupDialog.getByLabel("Password", { exact: true }).fill("secret123");
    await signupDialog.getByLabel("Confirm Password").fill("secret123");
    await signupDialog.getByRole("button", { name: "Create Account" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("link", { name: "Jane Doe" })).toBeVisible();
  });
});
