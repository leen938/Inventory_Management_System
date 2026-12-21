import "dotenv/config";
import { PrismaClient, PurchaseStatus, UserRole } from "@/app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const ids = {
  category: {
    food: "40000000-0000-4000-8000-000000000001",
    meat: "40000000-0000-4000-8000-000000000002",
    chicken: "40000000-0000-4000-8000-000000000003",
    produce: "40000000-0000-4000-8000-000000000004",
    pantry: "40000000-0000-4000-8000-000000000005",
    dairy: "40000000-0000-4000-8000-000000000006",
  },
  item: {
    chicken: "50000000-0000-4000-8000-000000000001",
    rice: "50000000-0000-4000-8000-000000000002",
    apples: "50000000-0000-4000-8000-000000000003",
    oliveOil: "50000000-0000-4000-8000-000000000004",
    milk: "50000000-0000-4000-8000-000000000005",
  },
  supplier: {
    cityMarket: "60000000-0000-4000-8000-000000000001",
    wholesaleFoods: "60000000-0000-4000-8000-000000000002",
    greenFarm: "60000000-0000-4000-8000-000000000003",
  },
  suggestion: [
    "80000000-0000-4000-8000-000000000001",
    "80000000-0000-4000-8000-000000000002",
    "80000000-0000-4000-8000-000000000003",
  ],
  purchase: [
    "90000000-0000-4000-8000-000000000001",
    "90000000-0000-4000-8000-000000000002",
    "90000000-0000-4000-8000-000000000003",
  ],
  receipt: [
    "a0000000-0000-4000-8000-000000000001",
    "a0000000-0000-4000-8000-000000000002",
  ],
};

// The demo users' password comes from the environment, never from the code: a password written
// here would let anyone who has read the repository log in as the seeded manager.
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? "";
const BCRYPT_ROUNDS = 12;

function daysAgo(days: number): Date {
  const date = new Date();
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - days),
  );
}

// Seed receipts are real files in the same folder the upload endpoint uses
// (uploads/receipts), so GET /purchases/{id}/receipt/file can return them.
const RECEIPTS_FOLDER = "uploads/receipts";

// A small one-page PDF with a few lines of text (a stand-in for a scanned receipt).
function receiptPdf(lines: string[]): Buffer {
  // text in a PDF string must escape ( ) and backslash
  const text = lines
    .map((line, i) => `BT /F1 12 Tf 50 ${780 - i * 18} Td (${line.replace(/[()\\]/g, "\\$&")}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((object, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  // the cross-reference table lists where each object starts (byte offsets)
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

// Writes the seed receipt files (overwriting them on every run) and returns their paths.
async function writeSeedReceipts(
  receipts: { name: string; lines: string[] }[],
): Promise<string[]> {
  await mkdir(path.join(process.cwd(), RECEIPTS_FOLDER), { recursive: true });
  const paths: string[] = [];
  for (const receipt of receipts) {
    const filePath = `${RECEIPTS_FOLDER}/${receipt.name}`;
    await writeFile(path.join(process.cwd(), filePath), receiptPdf(receipt.lines));
    paths.push(filePath);
  }
  return paths;
}

async function main() {
  if (SEED_PASSWORD.length < 8) {
    throw new Error("Set SEED_PASSWORD (at least 8 characters) to the password the seeded demo users should get");
  }
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  // Hash once, outside the transaction. Login must verify with bcrypt.compare().
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);
  // files are written before the transaction (the file system is not part of it)
  const [wholesaleReceipt, greenFarmReceipt] = await writeSeedReceipts([
    {
      name: "seed-wholesale-foods-001.pdf",
      lines: ["Wholesale Foods", "Seed receipt", "Chicken breast 18 kg x 6.50 = 117.00", "Long-grain rice 25 kg x 2.25 = 56.25", "Total: 173.25"],
    },
    {
      name: "seed-green-farm-001.pdf",
      lines: ["Green Farm Co-op", "Seed receipt", "Apples 10 kg x 3.10 = 31.00", "Whole milk 12 L x 1.25 = 15.00", "Total: 46.00"],
    },
  ]);

  await prisma.$transaction(async (tx) => {
    const owner = await tx.user.upsert({
      where: { email: "owner@example.test" },
      update: { password: passwordHash, name: "Owner", role: UserRole.MANAGER },
      create: {
        email: "owner@example.test",
        password: passwordHash,
        name: "Owner",
        role: UserRole.MANAGER,
      },
    });
    const buyer = await tx.user.upsert({
      where: { email: "buyer@example.test" },
      update: { password: passwordHash, name: "Buyer", role: UserRole.STAFF },
      create: {
        email: "buyer@example.test",
        password: passwordHash,
        name: "Buyer",
        role: UserRole.STAFF,
      },
    });

    const categories = [
      { id: ids.category.food, name: "Food", parentId: null },
      { id: ids.category.meat, name: "Meat", parentId: ids.category.food },
      { id: ids.category.chicken, name: "Chicken", parentId: ids.category.meat },
      { id: ids.category.produce, name: "Produce", parentId: ids.category.food },
      { id: ids.category.pantry, name: "Pantry", parentId: ids.category.food },
      { id: ids.category.dairy, name: "Dairy", parentId: ids.category.food },
    ];

    for (const category of categories) {
      await tx.category.upsert({
        where: { id: category.id },
        update: { name: category.name, parentId: category.parentId },
        create: category,
      });
    }

    const suppliers = [
      {
        id: ids.supplier.cityMarket,
        name: "City Market Supply",
        phoneNumber: "+1-555-0101",
        location: "Downtown",
      },
      {
        id: ids.supplier.wholesaleFoods,
        name: "Wholesale Foods",
        phoneNumber: "+1-555-0102",
        location: "Industrial District",
      },
      {
        id: ids.supplier.greenFarm,
        name: "Green Farm Co-op",
        phoneNumber: null,
        location: "North Valley",
      },
    ];

    for (const supplier of suppliers) {
      const { id, ...data } = supplier;
      await tx.supplier.upsert({
        where: { id },
        update: data,
        create: supplier,
      });
    }

    const items = [
      {
        id: ids.item.chicken,
        name: "Chicken breast",
        categoryId: ids.category.chicken,
        stock: "4",
        minStock: "10",
        unit: "kg",
        lastPurchaseDate: daysAgo(5),
        lastPurchasePrice: "6.50",
      },
      {
        id: ids.item.rice,
        name: "Long-grain rice",
        categoryId: ids.category.pantry,
        stock: "32",
        minStock: "8",
        unit: "kg",
        lastPurchaseDate: daysAgo(5),
        lastPurchasePrice: "2.25",
      },
      {
        id: ids.item.apples,
        name: "Apples",
        categoryId: ids.category.produce,
        stock: "3",
        minStock: "5",
        unit: "kg",
        lastPurchaseDate: daysAgo(2),
        lastPurchasePrice: "3.10",
      },
      {
        id: ids.item.oliveOil,
        name: "Olive oil",
        categoryId: ids.category.pantry,
        stock: "1.5",
        minStock: "3",
        unit: "L",
        lastPurchaseDate: daysAgo(12),
        lastPurchasePrice: "8.95",
      },
      {
        id: ids.item.milk,
        name: "Whole milk",
        categoryId: ids.category.dairy,
        stock: "8",
        minStock: "6",
        unit: "L",
        lastPurchaseDate: daysAgo(2),
        lastPurchasePrice: "1.25",
      },
    ];

    for (const item of items) {
      const { id, ...data } = item;
      await tx.inventoryItem.upsert({
        where: { id },
        update: data,
        create: item,
      });
    }

    const supplierItems = [
      {
        inventoryItemId: ids.item.chicken,
        supplierId: ids.supplier.wholesaleFoods,
        price: "6.50",
        isPreferred: true,
      },
      {
        inventoryItemId: ids.item.chicken,
        supplierId: ids.supplier.cityMarket,
        price: "7.00",
        isPreferred: false,
      },
      {
        inventoryItemId: ids.item.rice,
        supplierId: ids.supplier.wholesaleFoods,
        price: "2.25",
        isPreferred: true,
      },
      {
        inventoryItemId: ids.item.apples,
        supplierId: ids.supplier.greenFarm,
        price: "3.10",
        isPreferred: true,
      },
      {
        inventoryItemId: ids.item.oliveOil,
        supplierId: ids.supplier.cityMarket,
        price: "8.95",
        isPreferred: true,
      },
      {
        inventoryItemId: ids.item.milk,
        supplierId: ids.supplier.cityMarket,
        price: "1.25",
        isPreferred: true,
      },
    ];

    for (const supplierItem of supplierItems) {
      const { inventoryItemId, supplierId, ...data } = supplierItem;
      await tx.inventoryItemSupplier.upsert({
        where: { inventoryItemId_supplierId: { inventoryItemId, supplierId } },
        update: data,
        create: supplierItem,
      });
    }

    const dailyStocks = [
      { itemId: ids.item.chicken, today: "4", yesterday: "6" },
      { itemId: ids.item.rice, today: "32", yesterday: "28" },
      { itemId: ids.item.apples, today: "3", yesterday: "4" },
      { itemId: ids.item.oliveOil, today: "1.5", yesterday: "2" },
      { itemId: ids.item.milk, today: "8", yesterday: "7" },
    ];

    // Upsert on the (inventoryItemId, date) unique key rather than a fixed id:
    // dates are relative to "today", so id-based upserts would collide on later days.
    for (const stock of dailyStocks) {
      for (const snapshot of [
        {
          currentStock: stock.yesterday,
          previousStock: null,
          date: yesterday,
        },
        {
          currentStock: stock.today,
          previousStock: stock.yesterday,
          date: today,
        },
      ]) {
        await tx.dailyStock.upsert({
          where: {
            inventoryItemId_date: {
              inventoryItemId: stock.itemId,
              date: snapshot.date,
            },
          },
          update: {
            currentStock: snapshot.currentStock,
            previousStock: snapshot.previousStock,
          },
          create: {
            inventoryItemId: stock.itemId,
            currentStock: snapshot.currentStock,
            previousStock: snapshot.previousStock,
            date: snapshot.date,
          },
        });
      }
    }

    const suggestions = [
      {
        id: ids.suggestion[0],
        inventoryItemId: ids.item.chicken,
        supplierId: ids.supplier.wholesaleFoods,
        suggestedQuantity: "6",
        status: PurchaseStatus.PENDING,
      },
      {
        id: ids.suggestion[1],
        inventoryItemId: ids.item.apples,
        supplierId: null,
        suggestedQuantity: "2",
        status: PurchaseStatus.PENDING,
      },
      {
        id: ids.suggestion[2],
        inventoryItemId: ids.item.oliveOil,
        supplierId: ids.supplier.cityMarket,
        suggestedQuantity: "1.5",
        status: PurchaseStatus.PURCHASED,
      },
    ];

    for (const suggestion of suggestions) {
      const { id, ...data } = suggestion;
      await tx.purchaseListSuggestion.upsert({
        where: { id },
        update: data,
        create: suggestion,
      });
    }

    const purchases = [
      {
        id: ids.purchase[0],
        userId: owner.id,
        supplierId: ids.supplier.wholesaleFoods,
        purchaseDate: daysAgo(5),
        total: "173.25",
      },
      {
        id: ids.purchase[1],
        userId: buyer.id,
        supplierId: ids.supplier.greenFarm,
        purchaseDate: daysAgo(2),
        total: "46.00",
      },
      {
        id: ids.purchase[2],
        userId: buyer.id,
        supplierId: ids.supplier.cityMarket,
        purchaseDate: today,
        total: "35.80",
      },
    ];

    for (const purchase of purchases) {
      const { id, ...data } = purchase;
      await tx.purchase.upsert({
        where: { id },
        update: data,
        create: purchase,
      });
    }

    const purchaseItems = [
      {
        purchaseId: ids.purchase[0],
        inventoryItemId: ids.item.chicken,
        quantity: "18",
        price: "6.50",
      },
      {
        purchaseId: ids.purchase[0],
        inventoryItemId: ids.item.rice,
        quantity: "25",
        price: "2.25",
      },
      {
        purchaseId: ids.purchase[1],
        inventoryItemId: ids.item.apples,
        quantity: "10",
        price: "3.10",
      },
      {
        purchaseId: ids.purchase[1],
        inventoryItemId: ids.item.milk,
        quantity: "12",
        price: "1.25",
      },
      {
        purchaseId: ids.purchase[2],
        inventoryItemId: ids.item.oliveOil,
        quantity: "4",
        price: "8.95",
      },
    ];

    for (const item of purchaseItems) {
      const { purchaseId, inventoryItemId, ...data } = item;
      await tx.purchaseItem.upsert({
        where: { purchaseId_inventoryItemId: { purchaseId, inventoryItemId } },
        update: data,
        create: item,
      });
    }

    const receipts = [
      {
        id: ids.receipt[0],
        purchaseId: ids.purchase[0],
        file: wholesaleReceipt,
        uploadedAt: daysAgo(5),
      },
      {
        id: ids.receipt[1],
        purchaseId: ids.purchase[1],
        file: greenFarmReceipt,
        uploadedAt: daysAgo(2),
      },
    ];

    for (const receipt of receipts) {
      await tx.receipt.upsert({
        where: { purchaseId: receipt.purchaseId },
        update: { file: receipt.file, uploadedAt: receipt.uploadedAt },
        create: receipt,
      });
    }
  }, { timeout: 60000, maxWait: 10000 });
}

main()
  .then(() => {
    console.log("Seed data created or updated successfully.");
  })
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
