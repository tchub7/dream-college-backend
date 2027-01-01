CREATE TABLE "user_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"terms_accepted" boolean NOT NULL,
	"privacy_policy_accepted" boolean NOT NULL,
	"accepted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"terms_version" varchar(32) NOT NULL,
	"privacy_policy_version" varchar(32) NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"source" varchar(32) DEFAULT 'web' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_consents" ADD CONSTRAINT "user_consents_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_consents_userId_idx" ON "user_consents" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_consents_user_versions_unique" ON "user_consents" USING btree ("user_id","terms_version","privacy_policy_version");