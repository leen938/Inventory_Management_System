-- Support for the auth spec (/auth/login, roles) and the remaining endpoints.
-- Generated with `prisma migrate diff`, then edited by hand:
--   * users.name is backfilled from the email before it becomes NOT NULL
--   * a partial unique index allows only ONE pending suggestion per item
--     (Prisma's schema language cannot express partial indexes, so it lives only here)

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MANAGER', 'STAFF');

-- CreateEnum
CREATE TYPE "ReceiptStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED');

-- AlterTable
ALTER TABLE "daily_stocks" ADD COLUMN     "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updated_at" TIMESTAMP(3);

-- AlterTable (fails loudly if any link has no price)
ALTER TABLE "inventory_item_suppliers" ALTER COLUMN "price" SET NOT NULL;

-- AlterTable
ALTER TABLE "receipts" ADD COLUMN     "extracted_text" TEXT,
ADD COLUMN     "processing_status" "ReceiptStatus" NOT NULL DEFAULT 'PENDING';

-- AlterTable: name is filled from the email for existing users, then required
ALTER TABLE "users" ADD COLUMN     "name" TEXT,
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'STAFF';
UPDATE "users" SET "name" = split_part("email", '@', 1) WHERE "name" IS NULL;
ALTER TABLE "users" ALTER COLUMN "name" SET NOT NULL;

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "ip" TEXT NOT NULL,
    "attempted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "login_attempts_email_ip_attempted_at_idx" ON "login_attempts"("email", "ip", "attempted_at");

-- One pending suggestion per inventory item (POST /purchase-list-suggestions returns 409 otherwise)
CREATE UNIQUE INDEX "purchase_list_suggestions_one_pending_per_item" ON "purchase_list_suggestions"("inventory_item_id") WHERE "status" = 'PENDING';
