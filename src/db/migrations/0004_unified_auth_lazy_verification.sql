DROP INDEX "users_mobile_unique";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "mobile" SET DATA TYPE varchar(20);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "phone_number_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "users_mobile_idx" ON "users" USING btree ("mobile");--> statement-breakpoint
CREATE UNIQUE INDEX "users_verified_mobile_unique" ON "users" USING btree ("mobile") WHERE "users"."phone_number_verified" = true AND "users"."mobile" IS NOT NULL;