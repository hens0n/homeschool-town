CREATE TABLE "high_school_course_pool" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"title" text NOT NULL,
	"subject_area" text NOT NULL,
	"default_credits" double precision DEFAULT 1 NOT NULL,
	"recommended_grade" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "high_school_planned_courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"pool_course_id" uuid,
	"title" text NOT NULL,
	"subject_area" text NOT NULL,
	"grade_level" integer NOT NULL,
	"credits" double precision DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"notes" text,
	"sort_order" double precision DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "high_school_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"household_id" uuid NOT NULL,
	"student_user_id" uuid NOT NULL,
	"track_name" text DEFAULT 'Alabama Option A (General)' NOT NULL,
	"graduation_year" integer,
	"subject_targets_json" text NOT NULL,
	"milestones_json" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "high_school_plans_student_user_id_unique" UNIQUE("student_user_id")
);
--> statement-breakpoint
ALTER TABLE "high_school_course_pool" ADD CONSTRAINT "high_school_course_pool_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "high_school_planned_courses" ADD CONSTRAINT "high_school_planned_courses_plan_id_high_school_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."high_school_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "high_school_planned_courses" ADD CONSTRAINT "high_school_planned_courses_pool_course_id_high_school_course_pool_id_fk" FOREIGN KEY ("pool_course_id") REFERENCES "public"."high_school_course_pool"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "high_school_plans" ADD CONSTRAINT "high_school_plans_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "high_school_plans" ADD CONSTRAINT "high_school_plans_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;