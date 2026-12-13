CREATE TABLE "course_grade_settings" (
	"course_id" uuid PRIMARY KEY NOT NULL,
	"credits" double precision DEFAULT 1 NOT NULL,
	"grade_scale" text DEFAULT '10-point' NOT NULL,
	"evaluations_weight" double precision DEFAULT 60 NOT NULL,
	"practice_weight" double precision DEFAULT 40 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "course_grade_settings" ADD CONSTRAINT "course_grade_settings_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;