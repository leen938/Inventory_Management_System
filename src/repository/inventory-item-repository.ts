import inUseException from "@/exceptions/in-use-exceptions";
import invalidReferenceException from "@/exceptions/invalid-reference-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { fromDbDate } from "@/lib/date";
import { InventoryItem as InventoryItemRow, Prisma } from "@/app/generated/prisma/client";
import { Pagination } from "@/lib/pagination";
import { InventoryItem, InventoryItemQuery, InventoryItemUpdate, PriceHistoryQuery, SafeInventoryItem, SafePriceHistoryEntry } from "@/types/inventory-item";



export class inventoryItemRepository {
    // limit / offset undefined = every matching item (used by /low-stock, which is not paginated)
    static async getInventoryItems(query: Omit<InventoryItemQuery, keyof Pagination> & Partial<Pagination>): Promise<SafeInventoryItem[]> {
        // status is not stored: low_stock = stock < min_stock (compares two columns of the same row)
        const status = query.status === "low_stock"
            ? { stock: { lt: prisma.inventoryItem.fields.minStock } }
            : query.status === "good"
                ? { stock: { gte: prisma.inventoryItem.fields.minStock } }
                : {};

        const items = await prisma.inventoryItem.findMany({
            where: {
                name: query.search ? { contains: query.search, mode: "insensitive" } : undefined,
                categoryId: query.category_id,
                ...status,
            },
            // id as a tie-breaker keeps the order stable from one page to the next
            orderBy: [{ name: "asc" }, { id: "asc" }],
            take: query.limit,
            skip: query.offset,
        });
        return items.map(inventoryItemRepository.toSafeInventoryItem);
    }

    static async getInventoryItemById(id: string): Promise<SafeInventoryItem | null> {
        const item = await prisma.inventoryItem.findUnique({
            where: { id },
        });
        return item ? inventoryItemRepository.toSafeInventoryItem(item) : null;
    }

    static async createInventoryItem(data: InventoryItem): Promise<SafeInventoryItem> {
        try {
            const item = await prisma.inventoryItem.create({
                data: {
                    name: data.name,
                    categoryId: data.category_id,
                    stock: data.stock,
                    minStock: data.min_stock,
                    unit: data.unit,
                },
            });
            return inventoryItemRepository.toSafeInventoryItem(item);
        }
        catch (err) {
            inventoryItemRepository.throwKnownError(err);
            throw err;
        }
    }

    // undefined fields are not changed by prisma
    static async updateInventoryItem(id: string, data: InventoryItemUpdate): Promise<SafeInventoryItem> {
        try {
            const item = await prisma.inventoryItem.update({
                where: { id },
                data: {
                    name: data.name,
                    categoryId: data.category_id,
                    stock: data.stock,
                    minStock: data.min_stock,
                    unit: data.unit,
                },
            });
            return inventoryItemRepository.toSafeInventoryItem(item);
        }
        catch (err) {
            inventoryItemRepository.throwKnownError(err);
            throw err;
        }
    }

    static async deleteInventoryItem(id: string): Promise<void> {
        try {
            await prisma.inventoryItem.delete({
                where: { id },
            });
        }
        catch (err) {
            // P2003 = purchases, daily stocks, supplier links or suggestions still point at the item
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new inUseException("Inventory item is still used by purchases, daily stocks, supplier links or purchase suggestions and cannot be deleted");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Inventory item not found");
            }
            throw err;
        }
    }

    // newest purchase first
    static async getPriceHistory(itemId: string, query: PriceHistoryQuery): Promise<SafePriceHistoryEntry[]> {
        const lines = await prisma.purchaseItem.findMany({
            where: { inventoryItemId: itemId },
            include: { purchase: true },
            orderBy: [{ purchase: { purchaseDate: "desc" } }, { purchase: { createdAt: "desc" } }, { purchaseId: "desc" }],
            take: query.limit,
            skip: query.offset,
        });
        return lines.map((line) => ({
            purchase_id: line.purchaseId,
            purchase_date: fromDbDate(line.purchase.purchaseDate),
            supplier_id: line.purchase.supplierId,
            price: line.price.toFixed(2),
        }));
    }

    // create/update errors from the database -> our exceptions
    static throwKnownError(err: unknown): void {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            throw new uniqueException("Inventory item already exists in this category");
        }
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            throw new invalidReferenceException("Category does not exist");
        }
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            throw new notFoundException("Inventory item not found");
        }
    }

    // database row -> the spec's InventoryItem
    static toSafeInventoryItem(item: InventoryItemRow): SafeInventoryItem {
        return {
            id: item.id,
            name: item.name,
            category_id: item.categoryId,
            stock: item.stock.toNumber(),
            min_stock: item.minStock.toNumber(),
            unit: item.unit,
            last_purchase_date: item.lastPurchaseDate ? fromDbDate(item.lastPurchaseDate) : null,
            last_purchase_price: item.lastPurchasePrice ? item.lastPurchasePrice.toFixed(2) : null,
            status: item.stock.lessThan(item.minStock) ? "low_stock" : "good",
            created_at: item.createdAt,
        };
    }
}
