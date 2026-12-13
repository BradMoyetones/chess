CREATE TABLE "game" (
	"id" text PRIMARY KEY NOT NULL,
	"white_id" text,
	"black_id" text,
	"created_by" text,
	"base" integer NOT NULL,
	"increment" integer NOT NULL,
	"rated" boolean NOT NULL,
	"status" text NOT NULL,
	"moves" text DEFAULT '' NOT NULL,
	"white_ms" integer,
	"black_ms" integer,
	"last_move_at" timestamp,
	"result" text DEFAULT '*' NOT NULL,
	"termination" text,
	"white_rating" integer,
	"black_rating" integer,
	"white_rating_after" integer,
	"black_rating_after" integer,
	"rematch_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "rating" (
	"user_id" text NOT NULL,
	"category" text NOT NULL,
	"rating" double precision NOT NULL,
	"deviation" double precision NOT NULL,
	"volatility" double precision NOT NULL,
	"games" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rating_user_id_category_pk" PRIMARY KEY("user_id","category")
);
--> statement-breakpoint
ALTER TABLE "game" ADD CONSTRAINT "game_white_id_user_id_fk" FOREIGN KEY ("white_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game" ADD CONSTRAINT "game_black_id_user_id_fk" FOREIGN KEY ("black_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "game" ADD CONSTRAINT "game_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rating" ADD CONSTRAINT "rating_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_white_idx" ON "game" USING btree ("white_id");--> statement-breakpoint
CREATE INDEX "game_black_idx" ON "game" USING btree ("black_id");--> statement-breakpoint
CREATE INDEX "game_status_idx" ON "game" USING btree ("status");