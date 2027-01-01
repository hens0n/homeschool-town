ALTER TABLE "households" ADD COLUMN "attendance_target_days" integer DEFAULT 180 NOT NULL;--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "attendance_target_hours" integer DEFAULT 900 NOT NULL;--> statement-breakpoint
CREATE TABLE "lesson_help_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"course_id" uuid,
	"lesson_id" uuid,
	"message" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"parent_reply" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"resolved_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "study_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"course_id" uuid,
	"lesson_id" uuid,
	"label" text NOT NULL,
	"mode" text DEFAULT 'focus' NOT NULL,
	"duration_minutes" integer NOT NULL,
	"session_date" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lesson_help_requests" ADD CONSTRAINT "lesson_help_requests_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_help_requests" ADD CONSTRAINT "lesson_help_requests_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_help_requests" ADD CONSTRAINT "lesson_help_requests_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_help_requests" ADD CONSTRAINT "lesson_help_requests_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lesson_help_requests_household_status_idx" ON "lesson_help_requests" USING btree ("household_id","status");--> statement-breakpoint
CREATE INDEX "lesson_help_requests_student_status_idx" ON "lesson_help_requests" USING btree ("student_user_id","status");--> statement-breakpoint
CREATE INDEX "study_sessions_student_date_idx" ON "study_sessions" USING btree ("student_user_id","session_date");
