CREATE TYPE "public"."notification_category" AS ENUM('ARMY', 'NAVY', 'AIR_FORCE', 'DEFENCE', 'NEET_JEE', 'POLICE', 'GOVT_JOB', 'ADMIT_CARD', 'RESULT', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('ACTIVE', 'DRAFT', 'CLOSED');--> statement-breakpoint
CREATE TABLE "job_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(160) NOT NULL,
	"title" varchar(220) NOT NULL,
	"organization" varchar(180) NOT NULL,
	"category" "notification_category" DEFAULT 'DEFENCE' NOT NULL,
	"status" "notification_status" DEFAULT 'ACTIVE' NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"vacancies" varchar(80),
	"qualification" text,
	"age_limit" varchar(120),
	"salary" varchar(120),
	"location" varchar(120),
	"application_fee" varchar(120),
	"selection_process" text,
	"requirements" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	"start_date" varchar(60),
	"last_date" varchar(60),
	"exam_date" varchar(60),
	"pdf_url" text,
	"apply_url" text,
	"attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"show_in_ribbon" boolean DEFAULT false NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job_notifications" ADD CONSTRAINT "job_notifications_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "job_notifications_slug_unique" ON "job_notifications" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "job_notifications_status_idx" ON "job_notifications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_notifications_ribbon_idx" ON "job_notifications" USING btree ("show_in_ribbon","status");--> statement-breakpoint
CREATE INDEX "job_notifications_category_idx" ON "job_notifications" USING btree ("category");