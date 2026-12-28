ALTER TABLE "high_school_planned_courses" ADD COLUMN "course_id" uuid;--> statement-breakpoint
ALTER TABLE "high_school_planned_courses" ADD COLUMN "honors_level" text DEFAULT 'standard' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "calendar_feed_token" text;--> statement-breakpoint
ALTER TABLE "high_school_planned_courses" ADD CONSTRAINT "high_school_planned_courses_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_calendar_feed_token_unique" UNIQUE("calendar_feed_token");