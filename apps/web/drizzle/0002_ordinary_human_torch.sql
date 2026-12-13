ALTER TABLE "assignments" ADD COLUMN "lesson_id" uuid;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "overview" text;--> statement-breakpoint
ALTER TABLE "assignments" ADD CONSTRAINT "assignments_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("id") ON DELETE no action ON UPDATE no action;