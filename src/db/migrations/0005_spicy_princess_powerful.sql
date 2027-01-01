DROP INDEX "users_verified_mobile_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "users_verified_mobile_unique" ON "users" USING btree ("mobile") WHERE  = true AND "users"."mobile" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "phone_number_verified";