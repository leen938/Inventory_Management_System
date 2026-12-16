import prisma from "@/lib/db";
import { toDbDate } from "@/lib/date";
import { Prisma } from "@/app/generated/prisma/client";



export class reportRepository {
    // purchases between two dates (both included), with each line's item category
    static async getPurchasesBetween(startDate: string, endDate: string): Promise<{
        total: Prisma.Decimal;
        lines: { quantity: Prisma.Decimal; price: Prisma.Decimal; categoryId: string; categoryName: string }[];
    }[]> {
        const purchases = await prisma.purchase.findMany({
            where: { purchaseDate: { gte: toDbDate(startDate), lte: toDbDate(endDate) } },
            include: { items: { include: { inventoryItem: { include: { category: true } } } } },
        });
        return purchases.map((purchase) => ({
            total: purchase.total,
            lines: purchase.items.map((line) => ({
                quantity: line.quantity,
                price: line.price,
                categoryId: line.inventoryItem.categoryId,
                categoryName: line.inventoryItem.category.name,
            })),
        }));
    }
}
