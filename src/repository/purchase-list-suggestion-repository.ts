import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { InventoryItem, Prisma, PurchaseListSuggestion as SuggestionRow, PurchaseStatus } from "@/app/generated/prisma/client";
import { PurchaseListSuggestion, PurchaseListSuggestionQuery, PurchaseListSuggestionUpdate, SafePurchaseListSuggestion } from "@/types/purchase-list-suggestion";



export class purchaseListSuggestionRepository {
    static async getSuggestions(query: PurchaseListSuggestionQuery): Promise<SafePurchaseListSuggestion[]> {
        const suggestions = await prisma.purchaseListSuggestion.findMany({
            where: {
                status: query.status === "pending" ? PurchaseStatus.PENDING : query.status === "purchased" ? PurchaseStatus.PURCHASED : undefined,
                supplierId: query.supplier_id,
            },
            include: { inventoryItem: true },
            orderBy: { createdAt: "desc" },
        });
        return suggestions.map(purchaseListSuggestionRepository.toSafeSuggestion);
    }

    static async hasPendingSuggestion(inventoryItemId: string): Promise<boolean> {
        const pending = await prisma.purchaseListSuggestion.count({
            where: { inventoryItemId, status: PurchaseStatus.PENDING },
        });
        return pending > 0;
    }

    static async createSuggestion(data: PurchaseListSuggestion): Promise<SafePurchaseListSuggestion> {
        try {
            const suggestion = await prisma.purchaseListSuggestion.create({
                data: {
                    inventoryItemId: data.inventory_item_id,
                    supplierId: data.supplier_id ?? null,
                    suggestedQuantity: data.suggested_quantity,
                },
                include: { inventoryItem: true },
            });
            return purchaseListSuggestionRepository.toSafeSuggestion(suggestion);
        }
        catch (err) {
            // P2002 = the database allows only one pending suggestion per item
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new uniqueException("A pending suggestion already exists for this item");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new notFoundException("Inventory item or supplier not found");
            }
            throw err;
        }
    }

    // undefined fields are not changed by prisma; supplier_id null removes the supplier
    static async updateSuggestion(id: string, data: PurchaseListSuggestionUpdate): Promise<SafePurchaseListSuggestion> {
        try {
            const suggestion = await prisma.purchaseListSuggestion.update({
                where: { id },
                data: {
                    supplierId: data.supplier_id,
                    suggestedQuantity: data.suggested_quantity,
                    status: data.status === "pending" ? PurchaseStatus.PENDING : data.status === "purchased" ? PurchaseStatus.PURCHASED : undefined,
                },
                include: { inventoryItem: true },
            });
            return purchaseListSuggestionRepository.toSafeSuggestion(suggestion);
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Purchase list suggestion not found");
            }
            // P2002 = setting it back to pending while the item already has another pending suggestion
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new uniqueException("A pending suggestion already exists for this item");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new notFoundException("Supplier not found");
            }
            throw err;
        }
    }

    static async deleteSuggestion(id: string): Promise<void> {
        try {
            await prisma.purchaseListSuggestion.delete({
                where: { id },
            });
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Purchase list suggestion not found");
            }
            throw err;
        }
    }

    // spec: items with stock < min_stock get suggested_quantity = min_stock - stock;
    // an existing pending suggestion is updated instead of duplicated
    static async generateSuggestions(): Promise<SafePurchaseListSuggestion[]> {
        return prisma.$transaction(async (tx) => {
            // lock the low items so a stock check running at the same time waits for us
            const lowItems = await tx.$queryRaw<{ id: string }[]>`
                SELECT id FROM inventory_items WHERE stock < min_stock ORDER BY id FOR UPDATE`;

            const saved: SafePurchaseListSuggestion[] = [];
            for (const { id } of lowItems) {
                const item = await tx.inventoryItem.findUniqueOrThrow({ where: { id } });
                saved.push(await purchaseListSuggestionRepository.savePendingSuggestion(tx, item, item.minStock.minus(item.stock)));
            }
            return saved;
        }, { timeout: 30000, maxWait: 10000 });
    }

    // used inside a transaction by generateSuggestions and by daily stock checks:
    // updates the item's pending suggestion, or creates one
    static async savePendingSuggestion(tx: Prisma.TransactionClient, item: InventoryItem, quantity: Prisma.Decimal): Promise<SafePurchaseListSuggestion> {
        const pending = await tx.purchaseListSuggestion.findFirst({
            where: { inventoryItemId: item.id, status: PurchaseStatus.PENDING },
        });
        const suggestion = pending
            ? await tx.purchaseListSuggestion.update({
                where: { id: pending.id },
                data: { suggestedQuantity: quantity },
                include: { inventoryItem: true },
            })
            : await tx.purchaseListSuggestion.create({
                data: { inventoryItemId: item.id, suggestedQuantity: quantity },
                include: { inventoryItem: true },
            });
        return purchaseListSuggestionRepository.toSafeSuggestion(suggestion);
    }

    // used inside a daily stock check's transaction when an item is no longer low:
    // deletes its pending suggestion. true when there was one
    static async removePendingSuggestion(tx: Prisma.TransactionClient, inventoryItemId: string): Promise<boolean> {
        const result = await tx.purchaseListSuggestion.deleteMany({
            where: { inventoryItemId, status: PurchaseStatus.PENDING },
        });
        return result.count > 0;
    }

    // database row (with its item) -> the spec's PurchaseListSuggestionItem
    static toSafeSuggestion(suggestion: SuggestionRow & { inventoryItem: InventoryItem }): SafePurchaseListSuggestion {
        return {
            id: suggestion.id,
            inventory_item_id: suggestion.inventoryItemId,
            item_name: suggestion.inventoryItem.name,
            supplier_id: suggestion.supplierId,
            current_stock: suggestion.inventoryItem.stock.toNumber(),
            min_stock: suggestion.inventoryItem.minStock.toNumber(),
            suggested_quantity: suggestion.suggestedQuantity.toNumber(),
            unit: suggestion.inventoryItem.unit,
            status: suggestion.status === PurchaseStatus.PENDING ? "pending" : "purchased",
            created_at: suggestion.createdAt,
        };
    }
}
