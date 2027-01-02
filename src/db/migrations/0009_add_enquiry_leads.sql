CREATE TABLE "enquiry_leads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"mobile" varchar(15) NOT NULL,
	"course" varchar(100),
	"source" varchar(40) DEFAULT 'website' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "enquiry_leads_mobile_idx" ON "enquiry_leads" USING btree ("mobile");--> statement-breakpoint
CREATE INDEX "enquiry_leads_created_at_idx" ON "enquiry_leads" USING btree ("created_at");