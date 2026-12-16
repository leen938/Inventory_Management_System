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

    // every purchase line, newest purchase first (used to find price changes)
    static async getPurchaseLinesNewestFirst(): Promise<{ inventoryItemId: string; itemName: string; price: Prisma.Decimal }[]> {
        const lines = await prisma.purchaseItem.findMany({
            include: { inventoryItem: true },
            orderBy: [{ purchase: { purchaseDate: "desc" } }, { purchase: { createdAt: "desc" } }],
        });
        return lines.map((line) => ({
            inventoryItemId: line.inventoryItemId,
            itemName: line.inventoryItem.name,
            price: line.price,
        }));
    }
}
