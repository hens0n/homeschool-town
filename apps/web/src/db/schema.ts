import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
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
  attendanceTargetDays: integer("attendance_target_days").notNull().default(180),
  attendanceTargetHours: integer("attendance_target_hours").notNull().default(900),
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
  sessionVersion: integer("session_version").notNull().default(1),
  calendarFeedToken: text("calendar_feed_token").unique(),
});

export const courses = pgTable(
  "courses",
  {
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
  },
  (table) => [
    index("courses_household_id_idx").on(table.householdId),
    index("courses_student_user_id_idx").on(table.studentUserId),
  ],
);

export const lessons = pgTable(
  "lessons",
  {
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
  },
  (table) => [
    index("lessons_course_id_idx").on(table.courseId),
    index("lessons_due_date_idx").on(table.dueDate),
  ],
);

export const assignments = pgTable(
  "assignments",
  {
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
  },
  (table) => [
    index("assignments_course_id_idx").on(table.courseId),
    index("assignments_lesson_id_idx").on(table.lessonId),
  ],
);

export const assignmentTakings = pgTable(
  "assignment_takings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id),
    status: takingStatusEnum("status").notNull(),
    attemptNumber: integer("attempt_number").notNull().default(1),
    graded: boolean("graded").notNull().default(false),
    readyForReview: boolean("ready_for_review").notNull().default(false),
    completedDate: date("completed_date"),
  },
  (table) => [
    uniqueIndex("assignment_takings_assignment_student_attempt_uidx").on(
      table.assignmentId,
      table.studentUserId,
      table.attemptNumber,
    ),
    index("assignment_takings_student_user_id_idx").on(table.studentUserId),
  ],
);

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id),
    sortOrder: doublePrecision("sort_order").notNull(),
    prompt: text("prompt").notNull(),
    correctAnswer: text("correct_answer").notNull(),
    pointsPossible: doublePrecision("points_possible").notNull(),
    choices: text("choices"),
  },
  (table) => [index("questions_assignment_id_idx").on(table.assignmentId)],
);

export const studentAnswers = pgTable(
  "student_answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    takingId: uuid("taking_id")
      .notNull()
      .references(() => assignmentTakings.id),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id),
    value: text("value").notNull(),
    isCorrect: boolean("is_correct").notNull(),
  },
  (table) => [
    uniqueIndex("student_answers_taking_question_uidx").on(
      table.takingId,
      table.questionId,
    ),
  ],
);

export const gradeLines = pgTable(
  "grade_lines",
  {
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
  },
  (table) => [
    uniqueIndex("grade_lines_taking_question_uidx").on(
      table.takingId,
      table.questionId,
    ),
  ],
);

export const notes = pgTable(
  "notes",
  {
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
  },
  (table) => [
    index("notes_household_author_idx").on(
      table.householdId,
      table.authorUserId,
    ),
    index("notes_course_id_idx").on(table.courseId),
    index("notes_lesson_id_idx").on(table.lessonId),
  ],
);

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

export const noteTagLinks = pgTable(
  "note_tag_links",
  {
    noteId: uuid("note_id")
      .notNull()
      .references(() => notes.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => noteTags.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("note_tag_links_note_tag_uidx").on(table.noteId, table.tagId),
    index("note_tag_links_tag_id_idx").on(table.tagId),
  ],
);

export const calendarEvents = pgTable(
  "calendar_events",
  {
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
  },
  (table) => [
    index("calendar_events_household_date_idx").on(
      table.householdId,
      table.eventDate,
    ),
  ],
);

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

export const lessonVideoProgress = pgTable(
  "lesson_video_progress",
  {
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
  },
  (table) => [
    uniqueIndex("lesson_video_progress_lesson_student_uidx").on(
      table.lessonId,
      table.studentUserId,
    ),
    index("lesson_video_progress_student_user_id_idx").on(table.studentUserId),
  ],
);

export const bookAssignments = pgTable(
  "book_assignments",
  {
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
  },
  (table) => [
    uniqueIndex("book_assignments_household_book_student_uidx").on(
      table.householdId,
      table.bookId,
      table.studentUserId,
    ),
    index("book_assignments_student_user_id_idx").on(table.studentUserId),
  ],
);

export const calendarOperations = pgTable("calendar_operations", {
  id: uuid("id").defaultRandom().primaryKey(),
  householdId: uuid("household_id")
    .notNull()
    .references(() => households.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  snapshotJson: text("snapshot_json").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const dismissedAlerts = pgTable(
  "dismissed_alerts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    alertKey: text("alert_key").notNull(),
    dismissedAt: timestamp("dismissed_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("dismissed_alerts_user_key_uidx").on(
      table.userId,
      table.alertKey,
    ),
  ],
);

export const reportPeriods = pgTable(
  "report_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    sortOrder: doublePrecision("sort_order").notNull().default(0),
  },
  (table) => [index("report_periods_course_id_idx").on(table.courseId)],
);

export const schoolYears = pgTable(
  "school_years",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("school_years_household_id_idx").on(table.householdId)],
);

export const courseEnrollments = pgTable(
  "course_enrollments",
  {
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
  },
  (table) => [
    uniqueIndex("course_enrollments_course_student_year_uidx").on(
      table.courseId,
      table.studentUserId,
      table.schoolYearId,
    ),
    index("course_enrollments_student_user_id_idx").on(table.studentUserId),
    index("course_enrollments_school_year_id_idx").on(table.schoolYearId),
  ],
);

export const lessonSchedules = pgTable(
  "lesson_schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => courseEnrollments.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    dueDate: date("due_date"),
    skipped: boolean("skipped").notNull().default(false),
  },
  (table) => [
    uniqueIndex("lesson_schedules_enrollment_lesson_uidx").on(
      table.enrollmentId,
      table.lessonId,
    ),
    index("lesson_schedules_lesson_id_idx").on(table.lessonId),
    index("lesson_schedules_due_date_idx").on(table.dueDate),
  ],
);

export const highSchoolCoursePool = pgTable(
  "high_school_course_pool",
  {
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
  },
  (table) => [
    index("high_school_course_pool_household_id_idx").on(table.householdId),
  ],
);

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
  serviceHoursTarget: doublePrecision("service_hours_target"),
  subjectTargetsJson: text("subject_targets_json").notNull(),
  milestonesJson: text("milestones_json").notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const highSchoolPlannedCourses = pgTable(
  "high_school_planned_courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => highSchoolPlans.id, { onDelete: "cascade" }),
    poolCourseId: uuid("pool_course_id").references(
      () => highSchoolCoursePool.id,
      { onDelete: "set null" },
    ),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    subjectArea: text("subject_area").notNull(),
    gradeLevel: integer("grade_level").notNull(),
    credits: doublePrecision("credits").notNull().default(1),
    honorsLevel: text("honors_level").notNull().default("standard"),
    status: text("status").notNull().default("planned"),
    notes: text("notes"),
    sortOrder: doublePrecision("sort_order").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("high_school_planned_courses_plan_id_idx").on(table.planId),
  ],
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recordDate: date("record_date").notNull(),
    status: text("status").notNull().default("present"),
    instructionalMinutes: integer("instructional_minutes").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("attendance_records_student_date_uidx").on(
      table.studentUserId,
      table.recordDate,
    ),
    index("attendance_records_household_date_idx").on(
      table.householdId,
      table.recordDate,
    ),
  ],
);

export const readingLogs = pgTable(
  "reading_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    author: text("author"),
    pages: integer("pages").notNull().default(0),
    minutesRead: integer("minutes_read").notNull().default(0),
    dateFinished: date("date_finished").notNull(),
    rating: integer("rating"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("reading_logs_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
    index("reading_logs_date_idx").on(table.dateFinished),
  ],
);

export const fieldTrips = pgTable(
  "field_trips",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    location: text("location"),
    tripDate: date("trip_date").notNull(),
    hours: doublePrecision("hours").notNull().default(0),
    subjectTag: text("subject_tag"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("field_trips_household_date_idx").on(
      table.householdId,
      table.tripDate,
    ),
  ],
);

export const extracurricularLogs = pgTable(
  "extracurricular_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activity: text("activity").notNull(),
    category: text("category").notNull().default("volunteer"),
    organization: text("organization"),
    positionRole: text("position_role"),
    gradeLevel: integer("grade_level"),
    supervisorName: text("supervisor_name"),
    supervisorContact: text("supervisor_contact"),
    verified: boolean("verified").notNull().default(false),
    includeOnTranscript: boolean("include_on_transcript").notNull().default(true),
    activityDate: date("activity_date").notNull(),
    hours: doublePrecision("hours").notNull().default(0),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("extracurricular_logs_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const studentHonors = pgTable(
  "student_honors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    organization: text("organization"),
    level: text("level").notNull().default("local"),
    awardDate: date("award_date"),
    gradeLevel: integer("grade_level"),
    notes: text("notes"),
    includeOnTranscript: boolean("include_on_transcript").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("student_honors_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const routineTasks = pgTable(
  "routine_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").notNull().default("chore"),
    recurrence: text("recurrence").notNull().default("daily"),
    dueDate: date("due_date"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("routine_tasks_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const routineCompletions = pgTable(
  "routine_completions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    taskId: uuid("task_id")
      .notNull()
      .references(() => routineTasks.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    completedDate: date("completed_date").notNull(),
    completedAt: timestamp("completed_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("routine_completions_task_date_uidx").on(
      table.taskId,
      table.completedDate,
    ),
    index("routine_completions_student_date_idx").on(
      table.studentUserId,
      table.completedDate,
    ),
  ],
);

export const portfolioSamples = pgTable(
  "portfolio_samples",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    schoolYearId: uuid("school_year_id").references(() => schoolYears.id, {
      onDelete: "set null",
    }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    category: text("category").notNull().default("project"),
    sampleDate: date("sample_date").notNull(),
    description: text("description"),
    attachmentUrl: text("attachment_url"),
    attachmentName: text("attachment_name"),
    attachmentMimeType: text("attachment_mime_type"),
    attachmentData: text("attachment_data"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("portfolio_samples_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const budgetItems = pgTable(
  "budget_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    schoolYearId: uuid("school_year_id").references(() => schoolYears.id, {
      onDelete: "set null",
    }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    vendor: text("vendor"),
    category: text("category").notNull().default("curriculum"),
    amountCents: integer("amount_cents").notNull().default(0),
    purchasedDate: date("purchased_date"),
    renewalDate: date("renewal_date"),
    status: text("status").notNull().default("purchased"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("budget_items_household_idx").on(table.householdId),
  ],
);

export const standardizedTests = pgTable(
  "standardized_tests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    examType: text("exam_type").notNull().default("sat"),
    label: text("label").notNull(),
    testDate: date("test_date").notNull(),
    compositeScore: doublePrecision("composite_score"),
    maxScore: doublePrecision("max_score").notNull().default(1600),
    targetScore: doublePrecision("target_score"),
    percentile: integer("percentile"),
    sectionsJson: text("sections_json").notNull().default("[]"),
    includeOnTranscript: boolean("include_on_transcript").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("standardized_tests_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const externalCourseRecords = pgTable(
  "external_course_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseTitle: text("course_title").notNull(),
    providerName: text("provider_name").notNull(),
    recordType: text("record_type").notNull().default("coop"),
    subjectArea: text("subject_area").notNull().default("electives"),
    gradeLevel: integer("grade_level"),
    credits: doublePrecision("credits").notNull().default(1),
    honorsLevel: text("honors_level").notNull().default("standard"),
    gradeDisplay: text("grade_display").notNull(),
    gpaPoints: doublePrecision("gpa_points"),
    includeOnTranscript: boolean("include_on_transcript").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("external_course_records_household_student_idx").on(
      table.householdId,
      table.studentUserId,
    ),
  ],
);

export const externalReviewers = pgTable(
  "external_reviewers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    email: text("email"),
    roleType: text("role_type").notNull().default("coop_teacher"),
    accessLevel: text("access_level").notNull().default("read_only"),
    courseOrScope: text("course_or_scope").notNull(),
    reviewDate: date("review_date"),
    status: text("status").notNull().default("invited"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("external_reviewers_household_idx").on(table.householdId),
  ],
);

export const lessonHelpRequests = pgTable(
  "lesson_help_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "cascade",
    }),
    lessonId: uuid("lesson_id").references(() => lessons.id, {
      onDelete: "cascade",
    }),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    parentReply: text("parent_reply"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => [
    index("lesson_help_requests_household_status_idx").on(
      table.householdId,
      table.status,
    ),
    index("lesson_help_requests_student_status_idx").on(
      table.studentUserId,
      table.status,
    ),
  ],
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    householdId: uuid("household_id")
      .notNull()
      .references(() => households.id, { onDelete: "cascade" }),
    studentUserId: uuid("student_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, {
      onDelete: "set null",
    }),
    lessonId: uuid("lesson_id").references(() => lessons.id, {
      onDelete: "set null",
    }),
    label: text("label").notNull(),
    mode: text("mode").notNull().default("focus"),
    durationMinutes: integer("duration_minutes").notNull(),
    sessionDate: date("session_date").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("study_sessions_student_date_idx").on(
      table.studentUserId,
      table.sessionDate,
    ),
  ],
);