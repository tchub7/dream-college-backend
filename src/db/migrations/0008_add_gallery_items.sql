CREATE TYPE "public"."gallery_category" AS ENUM('CAMPUS', 'TRAINING', 'SELECTIONS', 'EVENTS', 'HOSTEL', 'CLASSROOM', 'OTHER');--> statement-breakpoint
CREATE TABLE "gallery_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(180) NOT NULL,
	"caption" text,
	"category" "gallery_category" DEFAULT 'CAMPUS' NOT NULL,
	"image_url" text NOT NULL,
	"storage_id" varchar(300),
	"alt_text" varchar(240),
	"event_date" varchar(60),
	"is_featured" boolean DEFAULT false NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gallery_items_published_idx" ON "gallery_items" USING btree ("is_published");--> statement-breakpoint
CREATE INDEX "gallery_items_category_idx" ON "gallery_items" USING btree ("category");--> statement-breakpoint
CREATE INDEX "gallery_items_featured_idx" ON "gallery_items" USING btree ("is_featured","sort_order");