-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_items" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "stock" DECIMAL(65,30) NOT NULL,
    "min_stock" DECIMAL(65,30) NOT NULL,
    "unit" TEXT NOT NULL,
    "last_purchase_date" DATE,
    "last_purchase_price" DECIMAL(65,30),
    "created_at" TIMESTAMP(3),

    CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suppliers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone_number" TEXT,
    "location" TEXT,
    "created_at" TIMESTAMP(3),

    CONSTRAINT "suppliers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_item_suppliers" (
    "inventory_item_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "price" DECIMAL(65,30),
    "is_preferred" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "inventory_item_suppliers_pkey" PRIMARY KEY ("inventory_item_id","supplier_id")
);

-- CreateTable
CREATE TABLE "daily_stocks" (
    "id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "current_stock" DECIMAL(65,30) NOT NULL,
    "previous_stock" DECIMAL(65,30),
    "date" DATE NOT NULL,

    CONSTRAINT "daily_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_list_suggestions" (
    "id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "supplier_id" TEXT,
    "suggested_quantity" DECIMAL(65,30) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3),

    CONSTRAINT "purchase_list_suggestions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "supplier_id" TEXT NOT NULL,
    "purchase_date" DATE NOT NULL,
    "total" DECIMAL(65,30) NOT NULL,
    "created_at" TIMESTAMP(3),

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_items" (
    "purchase_id" TEXT NOT NULL,
    "inventory_item_id" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "price" DECIMAL(65,30) NOT NULL,

    CONSTRAINT "purchase_items_pkey" PRIMARY KEY ("purchase_id","inventory_item_id")
);

-- CreateTable
CREATE TABLE "receipts" (
    "id" TEXT NOT NULL,
    "purchase_id" TEXT NOT NULL,
    "file" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3),

    CONSTRAINT "receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "inventory_items_name_category_id_idx" ON "inventory_items"("name", "category_id");

-- CreateIndex
CREATE INDEX "inventory_item_suppliers_supplier_id_idx" ON "inventory_item_suppliers"("supplier_id");

-- CreateIndex
CREATE INDEX "daily_stocks_inventory_item_id_idx" ON "daily_stocks"("inventory_item_id");

-- CreateIndex
CREATE INDEX "daily_stocks_date_idx" ON "daily_stocks"("date");

-- CreateIndex
CREATE INDEX "daily_stocks_inventory_item_id_date_idx" ON "daily_stocks"("inventory_item_id", "date");

-- CreateIndex
CREATE INDEX "purchase_list_suggestions_inventory_item_id_idx" ON "purchase_list_suggestions"("inventory_item_id");

-- CreateIndex
CREATE INDEX "purchase_list_suggestions_supplier_id_idx" ON "purchase_list_suggestions"("supplier_id");

-- CreateIndex
CREATE INDEX "purchase_list_suggestions_status_idx" ON "purchase_list_suggestions"("status");

-- CreateIndex
CREATE INDEX "purchase_list_suggestions_created_at_idx" ON "purchase_list_suggestions"("created_at");

-- CreateIndex
CREATE INDEX "purchases_user_id_idx" ON "purchases"("user_id");

-- CreateIndex
CREATE INDEX "purchases_supplier_id_idx" ON "purchases"("supplier_id");

-- CreateIndex
CREATE INDEX "purchases_purchase_date_idx" ON "purchases"("purchase_date");

-- CreateIndex
CREATE INDEX "purchase_items_inventory_item_id_idx" ON "purchase_items"("inventory_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "receipts_purchase_id_key" ON "receipts"("purchase_id");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_item_suppliers" ADD CONSTRAINT "inventory_item_suppliers_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_item_suppliers" ADD CONSTRAINT "inventory_item_suppliers_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_stocks" ADD CONSTRAINT "daily_stocks_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_suggestions" ADD CONSTRAINT "purchase_list_suggestions_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_list_suggestions" ADD CONSTRAINT "purchase_list_suggestions_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_items" ADD CONSTRAINT "purchase_items_inventory_item_id_fkey" FOREIGN KEY ("inventory_item_id") REFERENCES "inventory_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
