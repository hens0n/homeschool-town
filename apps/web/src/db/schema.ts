import {
  boolean,
  date,
  doublePrecision,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["parent", "student"]);
export const takingFlowEnum = pgEnum("taking_flow", [
  "OnlineAssessment",
  "EcontentTask",
  "Other",
]);
export const takingStatusEnum = pgEnum("taking_status", [
  "Incomplete",
  "Submitted",
  "Done",
  "Skipped",
  "Locked",
]);

export const households = pgTable("households", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  accountNumber: text("account_number").notNull(),
  schoolYearLabel: text("school_year_label"),
  entitlementsSyncedAt: timestamp("entitlements_synced_at"),
  wizardCompletedAt: timestamp("wizard_completed_at"),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  role: userRoleEnum("role").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  canGrade: boolean("can_grade").notNull().default(false),
  sortOrder: doublePrecision("sort_order").notNull().default(0),
  coopCode: text("coop_code"),
  coopName: text("coop_name"),
  aheEnrolled: boolean("ahe_enrolled").notNull().default(false),
  aheReviewRequestedAt: timestamp("ahe_review_requested_at"),
  themePreference: text("theme_preference").notNull().default("default"),
});

export const courses = pgTable("courses", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  studentUserId: uuid("student_user_id").references(() => users.id),
  title: text("title").notNull(),
  status: text("status").notNull().default("active"),
  dailyOrder: integer("daily_order").notNull().default(1),
  color: text("color").notNull().default("blue"),
  changeScheduleAfterStarting: boolean("change_schedule_after_starting")
    .notNull()
    .default(false),
  startDate: date("start_date"),
  scheduleType: text("schedule_type").notNull().default("same_every_week"),
  scheduleDays: text("schedule_days").notNull().default("Mon,Tue,Wed,Thu,Fri"),
  lessonsPerDay: integer("lessons_per_day").notNull().default(1),
  reportPeriodType: text("report_period_type").notNull().default("semester"),
  manuallyManageDates: boolean("manually_manage_dates")
    .notNull()
    .default(false),
  reportPeriodEndDatesJson: text("report_period_end_dates_json"),
  productExpiresAt: date("product_expires_at"),
  teacherName: text("teacher_name"),
  teacherBio: text("teacher_bio"),
  courseInfo: text("course_info"),
  resourcesJson: text("resources_json"),
});

export const lessons = pgTable("lessons", {
  id: uuid("id").defaultRandom().primaryKey(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id),
  title: text("title").notNull(),
  sortOrder: doublePrecision("sort_order").notNull(),
  dueLabel: text("due_label"),
  dueDate: date("due_date"),
  overview: text("overview"),
  videoTitle: text("video_title"),
  videoDurationSeconds: doublePrecision("video_duration_seconds"),
});

export const assignments = pgTable("assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id),
  lessonId: uuid("lesson_id").references(() => lessons.id),
  title: text("title").notNull(),
  gradebookTitle: text("gradebook_title"),
  sortOrder: integer("sort_order").notNull().default(1),
  expectedDurationSeconds: integer("expected_duration_seconds"),
  flow: takingFlowEnum("flow").notNull(),
  weightCategory: text("weight_category"),
});

export const assignmentTakings = pgTable("assignment_takings", {
  id: uuid("id").defaultRandom().primaryKey(),
  assignmentId: uuid("assignment_id")
    .notNull()
    .references(() => assignments.id),
  studentUserId: uuid("student_user_id")
    .notNull()
    .references(() => users.id),
  status: takingStatusEnum("status").notNull(),
  graded: boolean("graded").notNull().default(false),
  readyForReview: boolean("ready_for_review").notNull().default(false),
  completedDate: date("completed_date"),
});

export const questions = pgTable("questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  assignmentId: uuid("assignment_id")
    .notNull()
    .references(() => assignments.id),
  sortOrder: doublePrecision("sort_order").notNull(),
  prompt: text("prompt").notNull(),
  correctAnswer: text("correct_answer").notNull(),
  pointsPossible: doublePrecision("points_possible").notNull(),
  choices: text("choices"),
});

export const studentAnswers = pgTable("student_answers", {
  id: uuid("id").defaultRandom().primaryKey(),
  takingId: uuid("taking_id")
    .notNull()
    .references(() => assignmentTakings.id),
  questionId: uuid("question_id")
    .notNull()
    .references(() => questions.id),
  value: text("value").notNull(),
  isCorrect: boolean("is_correct").notNull(),
});

export const gradeLines = pgTable("grade_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  takingId: uuid("taking_id")
    .notNull()
    .references(() => assignmentTakings.id),
  questionId: uuid("question_id")
    .notNull()
    .references(() => questions.id),
  pointsEarned: doublePrecision("points_earned").notNull(),
  isCorrect: boolean("is_correct").notNull(),
  comment: text("comment"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const notes = pgTable("notes", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  authorUserId: uuid("author_user_id")
    .notNull()
    .references(() => users.id),
  courseId: uuid("course_id").references(() => courses.id),
  lessonId: uuid("lesson_id").references(() => lessons.id),
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  enableAlert: boolean("enable_alert").notNull().default(false),
  alertRead: boolean("alert_read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const noteTags = pgTable("note_tags", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  authorUserId: uuid("author_user_id")
    .notNull()
    .references(() => users.id),
  name: text("name").notNull(),
});

export const noteTagLinks = pgTable("note_tag_links", {
  noteId: uuid("note_id")
    .notNull()
    .references(() => notes.id, { onDelete: "cascade" }),
  tagId: uuid("tag_id")
    .notNull()
    .references(() => noteTags.id, { onDelete: "cascade" }),
});

export const calendarEvents = pgTable("calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id),
  studentUserId: uuid("student_user_id").references(() => users.id),
  title: text("title").notNull(),
  eventDate: date("event_date").notNull(),
  color: text("color").notNull().default("indigo"),
  recurrence: text("recurrence").notNull().default("never"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courseGradeSettings = pgTable("course_grade_settings", {
  courseId: uuid("course_id")
    .primaryKey()
    .references(() => courses.id, { onDelete: "cascade" }),
  credits: doublePrecision("credits").notNull().default(1),
  gradeScale: text("grade_scale").notNull().default("10-point"),
  gradeDisplay: text("grade_display").notNull().default("cumulative"),
  useGradeWeights: boolean("use_grade_weights").notNull().default(true),
  weightCategoriesJson: text("weight_categories_json"),
  evaluationsWeight: doublePrecision("evaluations_weight").notNull().default(60),
  practiceWeight: doublePrecision("practice_weight").notNull().default(40),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  fontSize: text("font_size").notNull().default("medium"),
  colorTheme: text("color_theme").notNull().default("default"),
  timeTracking: boolean("time_tracking").notNull().default(true),
  assessmentPasswordMode: text("assessment_password_mode")
    .notNull()
    .default("none"),
  assessmentPassword: text("assessment_password"),
  lateLessonsAlert: boolean("late_lessons_alert").notNull().default(true),
  upcomingAssessmentsAlert: boolean("upcoming_assessments_alert")
    .notNull()
    .default(true),
  allowImmediateReview: boolean("allow_immediate_review")
    .notNull()
    .default(false),
  enableAllReviewByParent: boolean("enable_all_review_by_parent")
    .notNull()
    .default(false),
  allowSeeGrades: boolean("allow_see_grades").notNull().default(true),
  workAhead: boolean("work_ahead").notNull().default(true),
  showTimer: boolean("show_timer").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const lessonVideoProgress = pgTable("lesson_video_progress", {
  id: uuid("id").defaultRandom().primaryKey(),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  studentUserId: uuid("student_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  watchCount: doublePrecision("watch_count").notNull().default(0),
  watchSeconds: doublePrecision("watch_seconds").notNull().default(0),
  highestCompletionPct: doublePrecision("highest_completion_pct")
    .notNull()
    .default(0),
  lastPositionSeconds: doublePrecision("last_position_seconds")
    .notNull()
    .default(0),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const bookAssignments = pgTable("book_assignments", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  bookId: text("book_id").notNull(),
  studentUserId: uuid("student_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  readSeconds: doublePrecision("read_seconds").notNull().default(0),
  lastPage: doublePrecision("last_page").notNull().default(1),
  bookmarksJson: text("bookmarks_json").notNull().default("[]"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const calendarOperations = pgTable("calendar_operations", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const dismissedAlerts = pgTable("dismissed_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  alertKey: text("alert_key").notNull(),
  dismissedAt: timestamp("dismissed_at").defaultNow().notNull(),
});

export const reportPeriods = pgTable("report_periods", {
  id: uuid("id").defaultRandom().primaryKey(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  sortOrder: doublePrecision("sort_order").notNull().default(0),
});

export const schoolYears = pgTable("school_years", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  isActive: boolean("is_active").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const courseEnrollments = pgTable("course_enrollments", {
  id: uuid("id").defaultRandom().primaryKey(),
  courseId: uuid("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  studentUserId: uuid("student_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  schoolYearId: uuid("school_year_id")
    .notNull()
    .references(() => schoolYears.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const lessonSchedules = pgTable("lesson_schedules", {
  id: uuid("id").defaultRandom().primaryKey(),
  enrollmentId: uuid("enrollment_id")
    .notNull()
    .references(() => courseEnrollments.id, { onDelete: "cascade" }),
  lessonId: uuid("lesson_id")
    .notNull()
    .references(() => lessons.id, { onDelete: "cascade" }),
  dueDate: date("due_date"),
  skipped: boolean("skipped").notNull().default(false),
});

export const highSchoolCoursePool = pgTable("high_school_course_pool", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  subjectArea: text("subject_area").notNull(),
  defaultCredits: doublePrecision("default_credits").notNull().default(1),
  recommendedGrade: integer("recommended_grade"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const highSchoolPlans = pgTable("high_school_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  studentUserId: uuid("student_user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  trackName: text("track_name").notNull().default("Alabama Option A (General)"),
  graduationYear: integer("graduation_year"),
  subjectTargetsJson: text("subject_targets_json").notNull(),
  milestonesJson: text("milestones_json").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const highSchoolPlannedCourses = pgTable("high_school_planned_courses", {
  id: uuid("id").defaultRandom().primaryKey(),
  planId: uuid("plan_id")
    .notNull()
    .references(() => highSchoolPlans.id, { onDelete: "cascade" }),
  poolCourseId: uuid("pool_course_id").references(
    () => highSchoolCoursePool.id,
    { onDelete: "set null" },
  ),
  title: text("title").notNull(),
  subjectArea: text("subject_area").notNull(),
  gradeLevel: integer("grade_level").notNull(),
  credits: doublePrecision("credits").notNull().default(1),
  status: text("status").notNull().default("planned"),
  notes: text("notes"),
  sortOrder: doublePrecision("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});