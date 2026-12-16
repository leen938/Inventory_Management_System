import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { inventoryItemRepository } from "@/repository/inventory-item-repository";
import { purchaseListSuggestionRepository } from "@/repository/purchase-list-suggestion-repository";
import { supplierRepository } from "@/repository/supplier-repository";
import { PurchaseListSuggestion, PurchaseListSuggestionQuery, PurchaseListSuggestionUpdate, SafePurchaseListSuggestion } from "@/types/purchase-list-suggestion";



export class PurchaseListSuggestionService {
    static async getSuggestions(query: PurchaseListSuggestionQuery): Promise<SafePurchaseListSuggestion[]> {
        const suggestions = await purchaseListSuggestionRepository.getSuggestions(query);
        return suggestions;
    }

    static async createSuggestion(data: PurchaseListSuggestion): Promise<SafePurchaseListSuggestion> {
        if (!(await inventoryItemRepository.getInventoryItemById(data.inventory_item_id))) {
            throw new notFoundException("Inventory item not found");
        }
        if (data.supplier_id && !(await supplierRepository.getSupplierById(data.supplier_id))) {
            throw new notFoundException("Supplier not found");
        }
        // spec: 409 when the item already has a pending suggestion (the database also enforces this)
        if (await purchaseListSuggestionRepository.hasPendingSuggestion(data.inventory_item_id)) {
            throw new uniqueException("A pending suggestion already exists for this item");
        }
        const suggestion = await purchaseListSuggestionRepository.createSuggestion(data);
        return suggestion;
    }

    static async updateSuggestion(id: string, data: PurchaseListSuggestionUpdate): Promise<SafePurchaseListSuggestion> {
        if (data.supplier_id && !(await supplierRepository.getSupplierById(data.supplier_id))) {
            throw new notFoundException("Supplier not found");
        }
        const suggestion = await purchaseListSuggestionRepository.updateSuggestion(id, data);
        return suggestion;
    }

    static async deleteSuggestion(id: string): Promise<void> {
        await purchaseListSuggestionRepository.deleteSuggestion(id);
    }

    static async generateSuggestions(): Promise<SafePurchaseListSuggestion[]> {
        const suggestions = await purchaseListSuggestionRepository.generateSuggestions();
        return suggestions;
    }
}
