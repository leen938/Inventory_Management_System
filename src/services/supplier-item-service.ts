import notFoundException from "@/exceptions/not-found-exceptions";
import { inventoryItemRepository } from "@/repository/inventory-item-repository";
import { supplierItemRepository } from "@/repository/supplier-item-repository";
import { supplierRepository } from "@/repository/supplier-repository";
import { SafeSupplierItem, SupplierItem, SupplierItemUpdate } from "@/types/supplier-item";



export class SupplierItemService {
    static async getSupplierItems(supplierId: string): Promise<SafeSupplierItem[]> {
        await SupplierItemService.checkSupplier(supplierId);
        const items = await supplierItemRepository.getSupplierItems(supplierId);
        return items;
    }

    static async createSupplierItem(supplierId: string, data: SupplierItem): Promise<SafeSupplierItem> {
        await SupplierItemService.checkSupplier(supplierId);
        if (!(await inventoryItemRepository.getInventoryItemById(data.inventory_item_id))) {
            throw new notFoundException("Inventory item not found");
        }
        const item = await supplierItemRepository.createSupplierItem(supplierId, data);
        return item;
    }

    static async updateSupplierItem(supplierId: string, itemId: string, data: SupplierItemUpdate): Promise<SafeSupplierItem> {
        const item = await supplierItemRepository.updateSupplierItem(supplierId, itemId, data);
        return item;
    }

    static async deleteSupplierItem(supplierId: string, itemId: string): Promise<void> {
        await supplierItemRepository.deleteSupplierItem(supplierId, itemId);
    }

    // 404 if the supplier does not exist
    static async checkSupplier(supplierId: string): Promise<void> {
        if (!(await supplierRepository.getSupplierById(supplierId))) {
            throw new notFoundException("Supplier not found");
        }
    }
}
