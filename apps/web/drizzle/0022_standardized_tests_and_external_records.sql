CREATE TABLE "standardized_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"exam_type" text DEFAULT 'sat' NOT NULL,
	"label" text NOT NULL,
	"test_date" date NOT NULL,
	"composite_score" double precision,
	"max_score" double precision DEFAULT 1600 NOT NULL,
	"target_score" double precision,
	"percentile" integer,
	"sections_json" text DEFAULT '[]' NOT NULL,
	"include_on_transcript" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "external_course_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"course_title" text NOT NULL,
	"provider_name" text NOT NULL,
	"record_type" text DEFAULT 'coop' NOT NULL,
	"subject_area" text DEFAULT 'electives' NOT NULL,
	"grade_level" integer,
	"credits" double precision DEFAULT 1 NOT NULL,
	"honors_level" text DEFAULT 'standard' NOT NULL,
	"grade_display" text NOT NULL,
	"gpa_points" double precision,
	"include_on_transcript" boolean DEFAULT true NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "external_reviewers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid,
	"name" text NOT NULL,
	"email" text,
	"role_type" text DEFAULT 'coop_teacher' NOT NULL,
	"access_level" text DEFAULT 'read_only' NOT NULL,
	"course_or_scope" text NOT NULL,
	"review_date" date,
	"status" text DEFAULT 'invited' NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "standardized_tests" ADD CONSTRAINT "standardized_tests_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "standardized_tests" ADD CONSTRAINT "standardized_tests_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_course_records" ADD CONSTRAINT "external_course_records_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_course_records" ADD CONSTRAINT "external_course_records_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_reviewers" ADD CONSTRAINT "external_reviewers_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "external_reviewers" ADD CONSTRAINT "external_reviewers_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "standardized_tests_household_student_idx" ON "standardized_tests" USING btree ("household_id","student_user_id");--> statement-breakpoint
CREATE INDEX "external_course_records_household_student_idx" ON "external_course_records" USING btree ("household_id","student_user_id");--> statement-breakpoint
CREATE INDEX "external_reviewers_household_idx" ON "external_reviewers" USING btree ("household_id");
