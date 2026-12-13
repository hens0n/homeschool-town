CREATE TABLE "lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"sort_order" double precision NOT NULL,
	"due_label" text
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "student_user_id" uuid;--> statement-breakpoint
UPDATE "courses" AS c
SET "student_user_id" = u.id
FROM "users" AS u
WHERE u.household_id = c.household_id
  AND u.role = 'student'
  AND c.student_user_id IS NULL;--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "student_user_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_student_user_id_users_id_fk" FOREIGN KEY ("student_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;