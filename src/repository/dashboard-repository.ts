import prisma from "@/lib/db";
import { fromDbDate, toDbDate } from "@/lib/date";
import { Prisma, PurchaseStatus } from "@/app/generated/prisma/client";
import { SafePurchaseSummary } from "@/types/dashboard";



export class dashboardRepository {
    static async getCounts(): Promise<{ inventoryItems: number; lowStockItems: number; pendingSuggestions: number }> {
        const [inventoryItems, lowStockItems, pendingSuggestions] = await Promise.all([
            prisma.inventoryItem.count(),
            // low stock = stock < min_stock (compares two columns of the same row)
            prisma.inventoryItem.count({ where: { stock: { lt: prisma.inventoryItem.fields.minStock } } }),
            prisma.purchaseListSuggestion.count({ where: { status: PurchaseStatus.PENDING } }),
        ]);
        return { inventoryItems, lowStockItems, pendingSuggestions };
    }

    // sum of purchase totals with a purchase date between the two dates (both included)
    static async getSpending(startDate: string, endDate: string): Promise<Prisma.Decimal> {
        const result = await prisma.purchase.aggregate({
            where: { purchaseDate: { gte: toDbDate(startDate), lte: toDbDate(endDate) } },
            _sum: { total: true },
        });
        return result._sum.total ?? new Prisma.Decimal(0);
    }

    static async getRecentPurchases(limit: number): Promise<SafePurchaseSummary[]> {
        const purchases = await prisma.purchase.findMany({
            include: { supplier: true },
            orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }],
            take: limit,
        });
        return purchases.map((purchase) => ({
            id: purchase.id,
            supplier_name: purchase.supplier.name,
            purchase_date: fromDbDate(purchase.purchaseDate),
            total: purchase.total.toFixed(2),
        }));
    }

    // The latest 2 purchase lines of every item (all a price change needs), newest purchase first.
    // ROW_NUMBER() numbers each item's lines from newest to oldest inside the database,
    // so only rows 1 and 2 per item are sent back instead of the whole purchase history.
    static async getLatestTwoPurchaseLinesPerItem(): Promise<{ inventoryItemId: string; itemName: string; price: Prisma.Decimal }[]> {
        const lines = await prisma.$queryRaw<{ inventory_item_id: string; item_name: string; price: string }[]>`
            SELECT ranked.inventory_item_id, ranked.item_name, ranked.price
            FROM (
                SELECT pi.inventory_item_id,
                       ii.name AS item_name,
                       pi.price::text AS price,
                       p.purchase_date,
                       p.created_at,
                       p.id AS purchase_id,
                       ROW_NUMBER() OVER (
                           PARTITION BY pi.inventory_item_id
                           ORDER BY p.purchase_date DESC, p.created_at DESC, p.id DESC
                       ) AS row_number
                FROM purchase_items pi
                JOIN purchases p ON p.id = pi.purchase_id
                JOIN inventory_items ii ON ii.id = pi.inventory_item_id
            ) ranked
            WHERE ranked.row_number <= 2
            ORDER BY ranked.purchase_date DESC, ranked.created_at DESC, ranked.purchase_id DESC, ranked.row_number`;
        return lines.map((line) => ({
            inventoryItemId: line.inventory_item_id,
            itemName: line.item_name,
            // read as text and turned into a Decimal, so money never passes through a float
            price: new Prisma.Decimal(line.price),
        }));
    }
}
