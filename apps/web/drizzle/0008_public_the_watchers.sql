CREATE TABLE "report_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"sort_order" double precision DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "school_year_label" text;--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "entitlements_synced_at" timestamp;--> statement-breakpoint
ALTER TABLE "households" ADD COLUMN "wizard_completed_at" timestamp;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "enable_alert" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "notes" ADD COLUMN "alert_read" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "sort_order" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "coop_code" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "coop_name" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ahe_enrolled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ahe_review_requested_at" timestamp;--> statement-breakpoint
ALTER TABLE "report_periods" ADD CONSTRAINT "report_periods_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;