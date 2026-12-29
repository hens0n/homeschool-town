CREATE TABLE "student_honors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"organization" text,
	"level" text DEFAULT 'local' NOT NULL,
	"award_date" date,
	"grade_level" integer,
	"notes" text,
	"include_on_transcript" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "organization" text;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "position_role" text;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "grade_level" integer;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "supervisor_name" text;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "supervisor_contact" text;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "extracurricular_logs" ADD COLUMN "include_on_transcript" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "high_school_plans" ADD COLUMN "service_hours_target" double precision;--> statement-breakpoint
ALTER TABLE "student_honors" ADD CONSTRAINT "student_honors_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_honors" ADD CONSTRAINT "student_honors_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "student_honors_household_student_idx" ON "student_honors" USING btree ("household_id","student_user_id");