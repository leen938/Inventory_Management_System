import invalidAmountException from "@/exceptions/invalid-amount-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import prisma from "@/lib/db";
import { fromDbDate, toDbDate } from "@/lib/date";
import { receiptRepository } from "@/repository/receipt-repository";
import { InventoryItem, Prisma, Purchase as PurchaseRow, PurchaseItem, Receipt, Supplier } from "@/app/generated/prisma/client";
import { PurchaseQuery, SafePurchase } from "@/types/purchase";

// a purchase with everything the spec's Purchase shows
const purchaseDetails = {
    supplier: true,
    items: { include: { inventoryItem: true }, orderBy: { inventoryItem: { name: "asc" } } },
    receipt: true,
} as const;

type PurchaseWithDetails = PurchaseRow & {
    supplier: Supplier;
    items: (PurchaseItem & { inventoryItem: InventoryItem })[];
    receipt: Receipt | null;
};



export class purchaseRepository {
    static async getPurchases(query: PurchaseQuery): Promise<SafePurchase[]> {
        const purchases = await prisma.purchase.findMany({
            where: {
                purchaseDate: query.purchase_date
                    ? toDbDate(query.purchase_date)
                    : {
                        gte: query.start_date ? toDbDate(query.start_date) : undefined,
                        lte: query.end_date ? toDbDate(query.end_date) : undefined,
                    },
                supplierId: query.supplier_id,
            },
            include: purchaseDetails,
            orderBy: [{ purchaseDate: "desc" }, { createdAt: "desc" }, { id: "asc" }],
            take: query.limit,
            skip: query.offset,
        });
        return purchases.map(purchaseRepository.toSafePurchase);
    }

    // a cheap existence check (getPurchaseById loads the lines and receipt too)
    static async purchaseExists(id: string): Promise<boolean> {
        return (await prisma.purchase.count({ where: { id } })) > 0;
    }

    static async getPurchaseById(id: string): Promise<SafePurchase | null> {
        const purchase = await prisma.purchase.findUnique({
            where: { id },
            include: purchaseDetails,
        });
        return purchase ? purchaseRepository.toSafePurchase(purchase) : null;
    }

    // Saves the purchase and its lines, then (same transaction) for every line:
    // - inventory_items.stock goes up by the quantity
    // - last_purchase_date / last_purchase_price are updated, unless the item already
    //   has a newer purchase (an old purchase entered late does not overwrite them)
    static async createPurchase(
        userId: string,
        data: { supplierId: string; purchaseDate: string; total: Prisma.Decimal; lines: { inventoryItemId: string; quantity: Prisma.Decimal; price: Prisma.Decimal }[] },
    ): Promise<SafePurchase> {
        try {
            return await prisma.$transaction(async (tx) => {
                const supplier = await tx.supplier.findUnique({ where: { id: data.supplierId } });
                const itemIds = data.lines.map((l) => l.inventoryItemId);
                const items = await tx.inventoryItem.count({ where: { id: { in: itemIds } } });
                if (!supplier || items !== itemIds.length) {
                    throw new notFoundException("Supplier or inventory item not found");
                }

                const purchase = await tx.purchase.create({
                    data: {
                        userId,
                        supplierId: data.supplierId,
                        purchaseDate: toDbDate(data.purchaseDate),
                        total: data.total,
                        items: {
                            create: data.lines.map((l) => ({ inventoryItemId: l.inventoryItemId, quantity: l.quantity, price: l.price })),
                        },
                    },
                });

                for (const line of data.lines) {
                    await tx.inventoryItem.update({
                        where: { id: line.inventoryItemId },
                        data: { stock: { increment: line.quantity } },
                    });
                    await tx.inventoryItem.updateMany({
                        where: {
                            id: line.inventoryItemId,
                            OR: [{ lastPurchaseDate: null }, { lastPurchaseDate: { lte: toDbDate(data.purchaseDate) } }],
                        },
                        data: { lastPurchaseDate: toDbDate(data.purchaseDate), lastPurchasePrice: line.price },
                    });
                }

                const saved = await tx.purchase.findUniqueOrThrow({ where: { id: purchase.id }, include: purchaseDetails });
                return purchaseRepository.toSafePurchase(saved);
            }, { timeout: 30000, maxWait: 10000 });
        }
        catch (err) {
            // P2020 = a value is too big for its column (stock DECIMAL(10,3) after the increase)
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2020") {
                throw new invalidAmountException("A quantity or total is too large");
            }
            // P2003 = the supplier, an item or the user was deleted while we were saving
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new notFoundException("Supplier or inventory item not found");
            }
            throw err;
        }
    }

    // database row -> the spec's Purchase. line_total is not stored: quantity * price, rounded to 2 decimals
    static toSafePurchase(purchase: PurchaseWithDetails): SafePurchase {
        return {
            id: purchase.id,
            supplier_id: purchase.supplierId,
            supplier_name: purchase.supplier.name,
            user_id: purchase.userId,
            purchase_date: fromDbDate(purchase.purchaseDate),
            total: purchase.total.toFixed(2),
            items: purchase.items.map((line) => ({
                inventory_item_id: line.inventoryItemId,
                item_name: line.inventoryItem.name,
                quantity: line.quantity.toNumber(),
                price: line.price.toFixed(2),
                line_total: line.quantity.mul(line.price).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2),
            })),
            receipt: purchase.receipt ? receiptRepository.toSafeReceipt(purchase.receipt) : null,
            created_at: purchase.createdAt,
        };
    }
}
