CREATE TABLE "attendance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"record_date" date NOT NULL,
	"status" text DEFAULT 'present' NOT NULL,
	"instructional_minutes" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "budget_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"school_year_id" uuid,
	"course_id" uuid,
	"title" text NOT NULL,
	"vendor" text,
	"category" text DEFAULT 'curriculum' NOT NULL,
	"amount_cents" integer DEFAULT 0 NOT NULL,
	"purchased_date" date,
	"renewal_date" date,
	"status" text DEFAULT 'purchased' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "extracurricular_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"activity" text NOT NULL,
	"category" text DEFAULT 'volunteer' NOT NULL,
	"activity_date" date NOT NULL,
	"hours" double precision DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "field_trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid,
	"title" text NOT NULL,
	"location" text,
	"trip_date" date NOT NULL,
	"hours" double precision DEFAULT 0 NOT NULL,
	"subject_tag" text,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolio_samples" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"school_year_id" uuid,
	"course_id" uuid,
	"title" text NOT NULL,
	"category" text DEFAULT 'project' NOT NULL,
	"sample_date" date NOT NULL,
	"description" text,
	"attachment_url" text,
	"attachment_name" text,
	"attachment_mime_type" text,
	"attachment_data" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reading_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"author" text,
	"pages" integer DEFAULT 0 NOT NULL,
	"minutes_read" integer DEFAULT 0 NOT NULL,
	"date_finished" date NOT NULL,
	"rating" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routine_completions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"completed_date" date NOT NULL,
	"completed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routine_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'chore' NOT NULL,
	"recurrence" text DEFAULT 'daily' NOT NULL,
	"due_date" date,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD CONSTRAINT "extracurricular_logs_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD CONSTRAINT "extracurricular_logs_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_trips" ADD CONSTRAINT "field_trips_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_trips" ADD CONSTRAINT "field_trips_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_samples" ADD CONSTRAINT "portfolio_samples_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_samples" ADD CONSTRAINT "portfolio_samples_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_samples" ADD CONSTRAINT "portfolio_samples_school_year_id_school_years_id_fk" FOREIGN KEY ("school_year_id") REFERENCES "public"."school_years"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolio_samples" ADD CONSTRAINT "portfolio_samples_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_logs" ADD CONSTRAINT "reading_logs_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_logs" ADD CONSTRAINT "reading_logs_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_completions" ADD CONSTRAINT "routine_completions_task_id_routine_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."routine_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_completions" ADD CONSTRAINT "routine_completions_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_tasks" ADD CONSTRAINT "routine_tasks_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routine_tasks" ADD CONSTRAINT "routine_tasks_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_records_student_date_uidx" ON "attendance_records" USING btree ("student_user_id","record_date");--> statement-breakpoint
CREATE INDEX "attendance_records_household_date_idx" ON "attendance_records" USING btree ("household_id","record_date");--> statement-breakpoint
CREATE INDEX "budget_items_household_idx" ON "budget_items" USING btree ("household_id");--> statement-breakpoint
CREATE INDEX "extracurricular_logs_household_student_idx" ON "extracurricular_logs" USING btree ("household_id","student_user_id");--> statement-breakpoint
CREATE INDEX "field_trips_household_date_idx" ON "field_trips" USING btree ("household_id","trip_date");--> statement-breakpoint
CREATE INDEX "portfolio_samples_household_student_idx" ON "portfolio_samples" USING btree ("household_id","student_user_id");--> statement-breakpoint
CREATE INDEX "reading_logs_household_student_idx" ON "reading_logs" USING btree ("household_id","student_user_id");--> statement-breakpoint
CREATE INDEX "reading_logs_date_idx" ON "reading_logs" USING btree ("date_finished");--> statement-breakpoint
CREATE UNIQUE INDEX "routine_completions_task_date_uidx" ON "routine_completions" USING btree ("task_id","completed_date");--> statement-breakpoint
CREATE INDEX "routine_completions_student_date_idx" ON "routine_completions" USING btree ("student_user_id","completed_date");--> statement-breakpoint
CREATE INDEX "routine_tasks_household_student_idx" ON "routine_tasks" USING btree ("household_id","student_user_id");