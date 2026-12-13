CREATE TABLE "puzzle" (
	"id" text PRIMARY KEY NOT NULL,
	"fen" text NOT NULL,
	"moves" text NOT NULL,
	"rating" integer NOT NULL,
	"themes" text NOT NULL,
	"plays" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "puzzle_attempt" (
	"user_id" text NOT NULL,
	"puzzle_id" text NOT NULL,
	"win" boolean NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "puzzle_attempt_user_id_puzzle_id_pk" PRIMARY KEY("user_id","puzzle_id")
);
--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "piece_set" text;--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "board_theme" text;--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "puzzle_rating" integer DEFAULT 1500 NOT NULL;--> statement-breakpoint
ALTER TABLE "puzzle_attempt" ADD CONSTRAINT "puzzle_attempt_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "puzzle_attempt" ADD CONSTRAINT "puzzle_attempt_puzzle_id_puzzle_id_fk" FOREIGN KEY ("puzzle_id") REFERENCES "public"."puzzle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "puzzle_rating_idx" ON "puzzle" USING btree ("rating");