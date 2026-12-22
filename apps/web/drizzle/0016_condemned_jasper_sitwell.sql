CREATE UNIQUE INDEX "assignment_takings_assignment_student_uidx" ON "assignment_takings" USING btree ("assignment_id","student_user_id");--> statement-breakpoint
CREATE INDEX "assignment_takings_student_user_id_idx" ON "assignment_takings" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX "assignments_course_id_idx" ON "assignments" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "assignments_lesson_id_idx" ON "assignments" USING btree ("lesson_id");--> statement-breakpoint
CREATE UNIQUE INDEX "book_assignments_household_book_student_uidx" ON "book_assignments" USING btree ("household_id","book_id","student_user_id");--> statement-breakpoint
CREATE INDEX "book_assignments_student_user_id_idx" ON "book_assignments" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX "calendar_events_household_date_idx" ON "calendar_events" USING btree ("household_id","event_date");--> statement-breakpoint
CREATE UNIQUE INDEX "course_enrollments_course_student_year_uidx" ON "course_enrollments" USING btree ("course_id","student_user_id","school_year_id");--> statement-breakpoint
CREATE INDEX "course_enrollments_student_user_id_idx" ON "course_enrollments" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX "course_enrollments_school_year_id_idx" ON "course_enrollments" USING btree ("school_year_id");--> statement-breakpoint
CREATE INDEX "courses_household_id_idx" ON "courses" USING btree ("household_id");--> statement-breakpoint
CREATE INDEX "courses_student_user_id_idx" ON "courses" USING btree ("student_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dismissed_alerts_user_key_uidx" ON "dismissed_alerts" USING btree ("user_id","alert_key");--> statement-breakpoint
CREATE UNIQUE INDEX "grade_lines_taking_question_uidx" ON "grade_lines" USING btree ("taking_id","question_id");--> statement-breakpoint
CREATE INDEX "high_school_course_pool_household_id_idx" ON "high_school_course_pool" USING btree ("household_id");--> statement-breakpoint
CREATE INDEX "high_school_planned_courses_plan_id_idx" ON "high_school_planned_courses" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_schedules_enrollment_lesson_uidx" ON "lesson_schedules" USING btree ("enrollment_id","lesson_id");--> statement-breakpoint
CREATE INDEX "lesson_schedules_lesson_id_idx" ON "lesson_schedules" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "lesson_schedules_due_date_idx" ON "lesson_schedules" USING btree ("due_date");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_video_progress_lesson_student_uidx" ON "lesson_video_progress" USING btree ("lesson_id","student_user_id");--> statement-breakpoint
CREATE INDEX "lesson_video_progress_student_user_id_idx" ON "lesson_video_progress" USING btree ("student_user_id");--> statement-breakpoint
CREATE INDEX "lessons_course_id_idx" ON "lessons" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "lessons_due_date_idx" ON "lessons" USING btree ("due_date");--> statement-breakpoint
CREATE UNIQUE INDEX "note_tag_links_note_tag_uidx" ON "note_tag_links" USING btree ("note_id","tag_id");--> statement-breakpoint
CREATE INDEX "note_tag_links_tag_id_idx" ON "note_tag_links" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "notes_household_author_idx" ON "notes" USING btree ("household_id","author_user_id");--> statement-breakpoint
CREATE INDEX "notes_course_id_idx" ON "notes" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "notes_lesson_id_idx" ON "notes" USING btree ("lesson_id");--> statement-breakpoint
CREATE INDEX "questions_assignment_id_idx" ON "questions" USING btree ("assignment_id");--> statement-breakpoint
CREATE INDEX "report_periods_course_id_idx" ON "report_periods" USING btree ("course_id");--> statement-breakpoint
CREATE INDEX "school_years_household_id_idx" ON "school_years" USING btree ("household_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_answers_taking_question_uidx" ON "student_answers" USING btree ("taking_id","question_id");