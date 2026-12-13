ALTER TABLE "assignments" ADD COLUMN "weight_category" text;--> statement-breakpoint
ALTER TABLE "course_grade_settings" ADD COLUMN "grade_display" text DEFAULT 'cumulative' NOT NULL;--> statement-breakpoint
ALTER TABLE "course_grade_settings" ADD COLUMN "use_grade_weights" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "course_grade_settings" ADD COLUMN "weight_categories_json" text;