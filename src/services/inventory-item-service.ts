import notFoundException from "@/exceptions/not-found-exceptions";
import { inventoryItemRepository } from "@/repository/inventory-item-repository";
import { InventoryItem, InventoryItemQuery, InventoryItemUpdate, PriceHistoryQuery, SafeInventoryItem, SafePriceHistoryEntry } from "@/types/inventory-item";



export class InventoryItemService {
    static async getInventoryItems(query: InventoryItemQuery): Promise<SafeInventoryItem[]> {
        const items = await inventoryItemRepository.getInventoryItems(query);
        return items;
    }

    // spec: stock < min_stock
    static async getLowStockItems(): Promise<SafeInventoryItem[]> {
        const items = await inventoryItemRepository.getInventoryItems({ status: "low_stock" });
        return items;
    }

    static async getInventoryItemById(id: string): Promise<SafeInventoryItem> {
        const item = await inventoryItemRepository.getInventoryItemById(id);
        if (!item) {
            throw new notFoundException("Inventory item not found");
        }
        return item;
    }

    static async createInventoryItem(data: InventoryItem): Promise<SafeInventoryItem> {
        const item = await inventoryItemRepository.createInventoryItem(data);
        return item;
    }

    static async updateInventoryItem(id: string, data: InventoryItemUpdate): Promise<SafeInventoryItem> {
        const item = await inventoryItemRepository.updateInventoryItem(id, data);
        return item;
    }

    static async deleteInventoryItem(id: string): Promise<void> {
        await inventoryItemRepository.deleteInventoryItem(id);
    }

    static async getPriceHistory(id: string, query: PriceHistoryQuery): Promise<SafePriceHistoryEntry[]> {
        // 404 if the item does not exist
        await InventoryItemService.getInventoryItemById(id);
        const history = await inventoryItemRepository.getPriceHistory(id, query);
        return history;
    }
}
