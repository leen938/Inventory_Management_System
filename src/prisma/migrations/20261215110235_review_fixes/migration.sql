-- Review fixes for PR #1.
-- Generated with `prisma migrate diff`, then edited by hand so existing data is kept:
--   * purchase_list_suggestions.status is converted in place instead of being dropped and re-added
--     (legacy 'ORDERED' rows become 'PURCHASED'; any other unknown value makes the cast fail loudly)
--   * created_at is backfilled before it becomes NOT NULL

-- CreateEnum
CREATE TYPE "PurchaseStatus" AS ENUM ('PENDING', 'PURCHASED');

-- DropIndex (replaced by unique indexes below)
DROP INDEX "daily_stocks_inventory_item_id_date_idx";

-- DropIndex (replaced by unique indexes below)
DROP INDEX "inventory_items_name_category_id_idx";

-- Backfill created_at so the NOT NULL constraints below cannot fail
UPDATE "inventory_items" SET "created_at" = CURRENT_TIMESTAMP WHERE "created_at" IS NULL;
UPDATE "suppliers" SET "created_at" = CURRENT_TIMESTAMP WHERE "created_at" IS NULL;
UPDATE "purchase_list_suggestions" SET "created_at" = CURRENT_TIMESTAMP WHERE "created_at" IS NULL;
UPDATE "purchases" SET "created_at" = CURRENT_TIMESTAMP WHERE "created_at" IS NULL;

-- AlterTable
ALTER TABLE "daily_stocks" ALTER COLUMN "current_stock" SET DATA TYPE DECIMAL(10,3),
ALTER COLUMN "previous_stock" SET DATA TYPE DECIMAL(10,3);

-- AlterTable
ALTER TABLE "inventory_item_suppliers" ALTER COLUMN "price" SET DATA TYPE DECIMAL(10,2);

-- AlterTable
ALTER TABLE "inventory_items" ALTER COLUMN "stock" SET DATA TYPE DECIMAL(10,3),
ALTER COLUMN "min_stock" SET DATA TYPE DECIMAL(10,3),
ALTER COLUMN "last_purchase_price" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "purchase_items" ALTER COLUMN "quantity" SET DATA TYPE DECIMAL(10,3),
ALTER COLUMN "price" SET DATA TYPE DECIMAL(10,2);

-- Convert status TEXT -> "PurchaseStatus" in place (keeps data and the existing status index)
ALTER TABLE "purchase_list_suggestions" ALTER COLUMN "status" DROP DEFAULT;
UPDATE "purchase_list_suggestions" SET "status" = 'PURCHASED' WHERE "status" = 'ORDERED';
ALTER TABLE "purchase_list_suggestions" ALTER COLUMN "status" SET DATA TYPE "PurchaseStatus" USING ("status"::"PurchaseStatus");

-- AlterTable
ALTER TABLE "purchase_list_suggestions" ALTER COLUMN "suggested_quantity" SET DATA TYPE DECIMAL(10,3),
ALTER COLUMN "status" SET DEFAULT 'PENDING',
ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "purchases" ALTER COLUMN "total" SET DATA TYPE DECIMAL(10,2),
ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "suppliers" ALTER COLUMN "created_at" SET NOT NULL,
ALTER COLUMN "created_at" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE UNIQUE INDEX "daily_stocks_inventory_item_id_date_key" ON "daily_stocks"("inventory_item_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_items_name_category_id_key" ON "inventory_items"("name", "category_id");
