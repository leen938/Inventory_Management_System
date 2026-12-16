import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { InventoryItem, InventoryItemSupplier, Prisma } from "@/app/generated/prisma/client";
import { SafeSupplierItem, SupplierItem, SupplierItemUpdate } from "@/types/supplier-item";



// the links between suppliers and inventory items (table inventory_item_suppliers)
export class supplierItemRepository {
    static async getSupplierItems(supplierId: string): Promise<SafeSupplierItem[]> {
        const links = await prisma.inventoryItemSupplier.findMany({
            where: { supplierId },
            include: { inventoryItem: true },
            orderBy: { inventoryItem: { name: "asc" } },
        });
        return links.map(supplierItemRepository.toSafeSupplierItem);
    }

    static async createSupplierItem(supplierId: string, data: SupplierItem): Promise<SafeSupplierItem> {
        try {
            const link = await prisma.inventoryItemSupplier.create({
                data: {
                    supplierId,
                    inventoryItemId: data.inventory_item_id,
                    price: data.price,
                    isPreferred: data.is_preferred,
                },
                include: { inventoryItem: true },
            });
            return supplierItemRepository.toSafeSupplierItem(link);
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new uniqueException("Item is already linked to this supplier");
            }
            // P2003 = the supplier or item was deleted after the service checked it
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new notFoundException("Supplier or inventory item not found");
            }
            throw err;
        }
    }

    // undefined fields are not changed by prisma
    static async updateSupplierItem(supplierId: string, itemId: string, data: SupplierItemUpdate): Promise<SafeSupplierItem> {
        try {
            const link = await prisma.inventoryItemSupplier.update({
                where: { inventoryItemId_supplierId: { inventoryItemId: itemId, supplierId } },
                data: {
                    price: data.price,
                    isPreferred: data.is_preferred,
                },
                include: { inventoryItem: true },
            });
            return supplierItemRepository.toSafeSupplierItem(link);
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("This item is not linked to this supplier");
            }
            throw err;
        }
    }

    // removes only the link; past purchases are not affected
    static async deleteSupplierItem(supplierId: string, itemId: string): Promise<void> {
        try {
            await prisma.inventoryItemSupplier.delete({
                where: { inventoryItemId_supplierId: { inventoryItemId: itemId, supplierId } },
            });
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("This item is not linked to this supplier");
            }
            throw err;
        }
    }

    // database row (with its item) -> the spec's SupplierItem
    static toSafeSupplierItem(link: InventoryItemSupplier & { inventoryItem: InventoryItem }): SafeSupplierItem {
        return {
            inventory_item_id: link.inventoryItemId,
            item_name: link.inventoryItem.name,
            supplier_id: link.supplierId,
            price: link.price.toFixed(2),
            is_preferred: link.isPreferred,
        };
    }
}
