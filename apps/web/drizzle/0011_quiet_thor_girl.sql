ALTER TABLE "courses" ADD COLUMN "daily_order" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "color" text DEFAULT 'blue' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "change_schedule_after_starting" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "schedule_type" text DEFAULT 'same_every_week' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "schedule_days" text DEFAULT 'Mon,Tue,Wed,Thu,Fri' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "lessons_per_day" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "report_period_type" text DEFAULT 'semester' NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "manually_manage_dates" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "report_period_end_dates_json" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "product_expires_at" date;