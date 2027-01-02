DROP INDEX "enquiry_leads_mobile_idx";--> statement-breakpoint
ALTER TABLE "enquiry_leads" ADD COLUMN "status" varchar(30) DEFAULT 'NEW' NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiry_leads" ADD COLUMN "enquiry_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiry_leads" ADD COLUMN "last_enquired_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "enquiry_leads" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "enquiry_leads_mobile_unique" ON "enquiry_leads" USING btree ("mobile");--> statement-breakpoint
CREATE INDEX "enquiry_leads_status_idx" ON "enquiry_leads" USING btree ("status");--> statement-breakpoint
CREATE INDEX "enquiry_leads_last_enquired_at_idx" ON "enquiry_leads" USING btree ("last_enquired_at");