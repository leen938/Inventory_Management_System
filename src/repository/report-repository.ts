import prisma from "@/lib/db";
import { toDbDate } from "@/lib/date";
import { Prisma } from "@/app/generated/prisma/client";



export class reportRepository {
    // purchases between two dates (both included), with each line's item category.
    // Only the lines are returned: the report builds every total from them.
    static async getPurchasesBetween(startDate: string, endDate: string): Promise<{
        lines: { quantity: Prisma.Decimal; price: Prisma.Decimal; categoryId: string; categoryName: string }[];
    }[]> {
        const purchases = await prisma.purchase.findMany({
            where: { purchaseDate: { gte: toDbDate(startDate), lte: toDbDate(endDate) } },
            include: { items: { include: { inventoryItem: { include: { category: true } } } } },
        });
        return purchases.map((purchase) => ({
            lines: purchase.items.map((line) => ({
                quantity: line.quantity,
                price: line.price,
                categoryId: line.inventoryItem.categoryId,
                categoryName: line.inventoryItem.category.name,
            })),
        }));
    }
}
