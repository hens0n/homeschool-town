ALTER TABLE "assignment_takings" ADD COLUMN "completed_date" date;--> statement-breakpoint
ALTER TABLE "assignments" ADD COLUMN "gradebook_title" text;--> statement-breakpoint
ALTER TABLE "assignments" ADD COLUMN "sort_order" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "assignments" ADD COLUMN "expected_duration_seconds" integer;--> statement-breakpoint
WITH ranked AS (
  SELECT id, ROW_NUMBER() OVER (PARTITION BY lesson_id ORDER BY id) AS rn
  FROM "assignments"
  WHERE lesson_id IS NOT NULL
)
UPDATE "assignments" a
SET sort_order = ranked.rn
FROM ranked
WHERE a.id = ranked.id;
