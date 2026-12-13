CREATE TABLE "book_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"book_id" text NOT NULL,
	"student_user_id" uuid NOT NULL,
	"read_seconds" double precision DEFAULT 0 NOT NULL,
	"last_page" double precision DEFAULT 1 NOT NULL,
	"bookmarks_json" text DEFAULT '[]' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "calendar_operations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"label" text NOT NULL,
	"snapshot_json" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dismissed_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"alert_key" text NOT NULL,
	"dismissed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lesson_video_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"lesson_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"watch_count" double precision DEFAULT 0 NOT NULL,
	"watch_seconds" double precision DEFAULT 0 NOT NULL,
	"highest_completion_pct" double precision DEFAULT 0 NOT NULL,
	"last_position_seconds" double precision DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"font_size" text DEFAULT 'medium' NOT NULL,
	"color_theme" text DEFAULT 'default' NOT NULL,
	"time_tracking" boolean DEFAULT true NOT NULL,
	"assessment_password_mode" text DEFAULT 'none' NOT NULL,
	"assessment_password" text,
	"late_lessons_alert" boolean DEFAULT true NOT NULL,
	"upcoming_assessments_alert" boolean DEFAULT true NOT NULL,
	"allow_immediate_review" boolean DEFAULT false NOT NULL,
	"enable_all_review_by_parent" boolean DEFAULT false NOT NULL,
	"allow_see_grades" boolean DEFAULT true NOT NULL,
	"work_ahead" boolean DEFAULT true NOT NULL,
	"show_timer" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN "color" text DEFAULT 'indigo' NOT NULL;--> statement-breakpoint
ALTER TABLE "calendar_events" ADD COLUMN "recurrence" text DEFAULT 'never' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "teacher_name" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "teacher_bio" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "course_info" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "resources_json" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "video_title" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "video_duration_seconds" double precision;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "choices" text;--> statement-breakpoint
ALTER TABLE "book_assignments" ADD CONSTRAINT "book_assignments_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "book_assignments" ADD CONSTRAINT "book_assignments_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "calendar_operations" ADD CONSTRAINT "calendar_operations_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dismissed_alerts" ADD CONSTRAINT "dismissed_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_video_progress" ADD CONSTRAINT "lesson_video_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_video_progress" ADD CONSTRAINT "lesson_video_progress_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;