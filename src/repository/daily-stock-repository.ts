import notFoundException from "@/exceptions/not-found-exceptions";
import prisma from "@/lib/db";
import { addDays, fromDbDate, toDbDate } from "@/lib/date";
import { purchaseListSuggestionRepository } from "@/repository/purchase-list-suggestion-repository";
import { DailyStock as DailyStockRow, InventoryItem, Prisma } from "@/app/generated/prisma/client";
import { DailyStock, DailyStockQuery, SafeDailyStock } from "@/types/daily-stock";



export class dailyStockRepository {
    static async getDailyStocks(query: DailyStockQuery): Promise<SafeDailyStock[]> {
        const records = await prisma.dailyStock.findMany({
            where: {
                date: query.date ? toDbDate(query.date) : undefined,
                inventoryItem: query.category_id ? { categoryId: query.category_id } : undefined,
            },
            include: { inventoryItem: true },
            orderBy: [{ date: "desc" }, { inventoryItem: { name: "asc" } }, { id: "asc" }],
            take: query.limit,
            skip: query.offset,
        });
        return records.map(dailyStockRepository.toSafeDailyStock);
    }

    // Saves stock counts for one date, all in one transaction (one bad item = nothing saved).
    // Spec rules for every item:
    // - one record per (item, date): a second check that day updates it, previous_stock stays
    // - previous_stock: today = the item's stock before the count; a past date = the count of the day before (or empty)
    // - only a check for today sets inventory_items.stock to the counted value, and only a check for today
    //   touches purchase suggestions: counted < min_stock creates or updates the item's pending suggestion,
    //   counted >= min_stock removes it
    static async saveStockCheck(date: string, isToday: boolean, counts: DailyStock[]): Promise<{
        records: { record: SafeDailyStock; created: boolean }[];
        suggestionsUpdated: number;
    }> {
        return prisma.$transaction(async (tx) => {
            // lock the items (in id order, so two checks cannot block each other);
            // a second check of the same item waits until this one is finished
            const ids = counts.map((c) => c.inventory_item_id);
            const found = await tx.$queryRaw<{ id: string }[]>`
                SELECT id FROM inventory_items WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
            const missing = ids.find((id) => !found.some((row) => row.id === id));
            if (missing) {
                throw new notFoundException(`Inventory item ${missing} not found`);
            }

            // read everything the loop needs up front (a few queries for the whole check,
            // instead of several per item)
            const dbDate = toDbDate(date);
            const [items, existingRecords, previousDayRecords, pendingSuggestions] = await Promise.all([
                tx.inventoryItem.findMany({ where: { id: { in: ids } } }),
                tx.dailyStock.findMany({ where: { inventoryItemId: { in: ids }, date: dbDate } }),
                // a past date: item.stock is today's value, not that day's, so previous_stock
                // is the count of the day before (empty when there is none)
                isToday ? [] : tx.dailyStock.findMany({
                    where: { inventoryItemId: { in: ids }, date: toDbDate(addDays(date, -1)) },
                    select: { inventoryItemId: true, currentStock: true },
                }),
                isToday ? purchaseListSuggestionRepository.getPendingSuggestionIds(tx, ids) : new Map<string, string>(),
            ]);
            const itemById = new Map(items.map((item) => [item.id, item]));
            const existingByItem = new Map(existingRecords.map((record) => [record.inventoryItemId, record]));
            const previousDayByItem = new Map(previousDayRecords.map((record) => [record.inventoryItemId, record.currentStock]));

            const records: { record: SafeDailyStock; created: boolean }[] = [];
            let suggestionsUpdated = 0;
            for (const count of counts) {
                const item = itemById.get(count.inventory_item_id)!;
                const existing = existingByItem.get(item.id);

                const saved = existing
                    ? await tx.dailyStock.update({
                        where: { id: existing.id },
                        data: { currentStock: count.current_stock, updatedAt: new Date() },
                    })
                    : await tx.dailyStock.create({
                        data: {
                            inventoryItemId: item.id,
                            currentStock: count.current_stock,
                            // today: the item's stock right before this count
                            previousStock: isToday ? item.stock : previousDayByItem.get(item.id) ?? null,
                            date: dbDate,
                        },
                    });

                // Only a check for today changes the live stock and the purchase suggestions
                // (an old count must not overwrite newer information).
                let current = item;
                if (isToday) {
                    current = await tx.inventoryItem.update({
                        where: { id: item.id },
                        data: { stock: count.current_stock },
                    });

                    const pendingId = pendingSuggestions.get(item.id) ?? null;
                    if (saved.currentStock.lessThan(item.minStock)) {
                        // still low: create or update the pending suggestion
                        await purchaseListSuggestionRepository.savePendingSuggestion(tx, current, item.minStock.minus(saved.currentStock), pendingId);
                        suggestionsUpdated++;
                    } else if (pendingId) {
                        // back at or above min_stock: the old pending suggestion is no longer needed
                        await purchaseListSuggestionRepository.removePendingSuggestion(tx, item.id);
                        suggestionsUpdated++;
                    }
                }

                records.push({ record: dailyStockRepository.toSafeDailyStock({ ...saved, inventoryItem: current }), created: !existing });
            }
            return { records, suggestionsUpdated };
        }, { timeout: 30000, maxWait: 10000 });
    }

    // database row (with its item) -> the spec's DailyStock
    static toSafeDailyStock(record: DailyStockRow & { inventoryItem: InventoryItem }): SafeDailyStock {
        return {
            id: record.id,
            inventory_item_id: record.inventoryItemId,
            item_name: record.inventoryItem.name,
            previous_stock: record.previousStock ? record.previousStock.toNumber() : null,
            current_stock: record.currentStock.toNumber(),
            minimum_stock: record.inventoryItem.minStock.toNumber(),
            unit: record.inventoryItem.unit,
            status: record.currentStock.lessThan(record.inventoryItem.minStock) ? "low_stock" : "good",
            date: fromDbDate(record.date),
            created_at: record.createdAt,
            updated_at: record.updatedAt,
        };
    }
}
