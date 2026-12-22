DROP INDEX "assignment_takings_assignment_student_uidx";--> statement-breakpoint
ALTER TABLE "assignment_takings" ADD COLUMN "attempt_number" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "assignment_takings_assignment_student_attempt_uidx" ON "assignment_takings" USING btree ("assignment_id","student_user_id","attempt_number");