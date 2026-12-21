import prisma from "@/lib/db";
import { toDbDate } from "@/lib/date";
import { Prisma } from "@/app/generated/prisma/client";



export class reportRepository {
    // Spending per category between two dates (both included), added up inside the database,
    // so a long date range does not load every purchase line into memory.
    // Each line counts as ROUND(quantity * price, 2): the same rounded line total a purchase's
    // total is built from (Postgres ROUND rounds halves up for these positive amounts).
    static async getCategoryTotalsBetween(startDate: string, endDate: string): Promise<{ categoryId: string; categoryName: string; total: Prisma.Decimal }[]> {
        const rows = await prisma.$queryRaw<{ category_id: string; category_name: string; total: string }[]>`
            SELECT ii.category_id,
                   c.name AS category_name,
                   SUM(ROUND(pi.quantity * pi.price, 2))::text AS total
            FROM purchases p
            JOIN purchase_items pi ON pi.purchase_id = p.id
            JOIN inventory_items ii ON ii.id = pi.inventory_item_id
            JOIN categories c ON c.id = ii.category_id
            WHERE p.purchase_date BETWEEN ${startDate}::date AND ${endDate}::date
            GROUP BY ii.category_id, c.name`;
        return rows.map((row) => ({
            categoryId: row.category_id,
            categoryName: row.category_name,
            // read as text and turned into a Decimal, so money never passes through a float
            total: new Prisma.Decimal(row.total),
        }));
    }

    static async countPurchasesBetween(startDate: string, endDate: string): Promise<number> {
        return prisma.purchase.count({
            where: { purchaseDate: { gte: toDbDate(startDate), lte: toDbDate(endDate) } },
        });
    }
}
