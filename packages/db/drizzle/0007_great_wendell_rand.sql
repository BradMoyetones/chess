ALTER TABLE "puzzle_attempt" ADD COLUMN "rating_after" integer;--> statement-breakpoint
CREATE INDEX "puzzle_attempt_user_idx" ON "puzzle_attempt" USING btree ("user_id","created_at");