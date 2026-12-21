import inUseException from "@/exceptions/in-use-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import prisma from "@/lib/db";
import { supplierItemRepository } from "@/repository/supplier-item-repository";
import { fromDbDate } from "@/lib/date";
import { Prisma, Supplier as SupplierRow } from "@/app/generated/prisma/client";
import { SafeSupplier, SafeSupplierDetails, Supplier, SupplierQuery, SupplierUpdate } from "@/types/supplier";



export class supplierRepository {
    static async getSuppliers(query: SupplierQuery): Promise<SafeSupplier[]> {
        const suppliers = await prisma.supplier.findMany({
            where: {
                name: query.search ? { contains: query.search, mode: "insensitive" } : undefined,
            },
            orderBy: [{ name: "asc" }, { id: "asc" }],
            take: query.limit,
            skip: query.offset,
        });
        return suppliers.map(supplierRepository.toSafeSupplier);
    }

    static async getSupplierById(id: string): Promise<SafeSupplier | null> {
        const supplier = await prisma.supplier.findUnique({
            where: { id },
        });
        return supplier ? supplierRepository.toSafeSupplier(supplier) : null;
    }

    // supplier + its items + how much was spent with it
    static async getSupplierDetails(id: string): Promise<SafeSupplierDetails | null> {
        const supplier = await prisma.supplier.findUnique({
            where: { id },
            include: {
                inventoryItems: {
                    include: { inventoryItem: true },
                    orderBy: { inventoryItem: { name: "asc" } },
                },
            },
        });
        if (!supplier) {
            return null;
        }
        const purchases = await prisma.purchase.aggregate({
            where: { supplierId: id },
            _sum: { total: true },
            _max: { purchaseDate: true },
        });
        return {
            ...supplierRepository.toSafeSupplier(supplier),
            items: supplier.inventoryItems.map(supplierItemRepository.toSafeSupplierItem),
            total_purchases: (purchases._sum.total ?? new Prisma.Decimal(0)).toFixed(2),
            last_purchase_date: purchases._max.purchaseDate ? fromDbDate(purchases._max.purchaseDate) : null,
        };
    }

    static async createSupplier(data: Supplier): Promise<SafeSupplier> {
        const supplier = await prisma.supplier.create({
            data: {
                name: data.name,
                phoneNumber: data.phone_number ?? null,
                location: data.location ?? null,
            },
        });
        return supplierRepository.toSafeSupplier(supplier);
    }

    // undefined fields are not changed by prisma; null clears phone_number / location
    static async updateSupplier(id: string, data: SupplierUpdate): Promise<SafeSupplier> {
        try {
            const supplier = await prisma.supplier.update({
                where: { id },
                data: {
                    name: data.name,
                    phoneNumber: data.phone_number,
                    location: data.location,
                },
            });
            return supplierRepository.toSafeSupplier(supplier);
        }
        catch (err) {
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Supplier not found");
            }
            throw err;
        }
    }

    // spec: a supplier with purchases cannot be deleted (409);
    // otherwise its supplier-item links are removed with it
    static async deleteSupplier(id: string): Promise<void> {
        try {
            await prisma.$transaction(async (tx) => {
                const purchases = await tx.purchase.count({ where: { supplierId: id } });
                if (purchases > 0) {
                    throw new inUseException("Supplier has purchase history and cannot be deleted");
                }
                await tx.inventoryItemSupplier.deleteMany({ where: { supplierId: id } });
                await tx.supplier.delete({ where: { id } });
            });
        }
        catch (err) {
            // P2003 = a purchase was added for this supplier while we were deleting it
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new inUseException("Supplier has purchase history and cannot be deleted");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Supplier not found");
            }
            throw err;
        }
    }

    // database row -> the spec's Supplier
    static toSafeSupplier(supplier: SupplierRow): SafeSupplier {
        return {
            id: supplier.id,
            name: supplier.name,
            phone_number: supplier.phoneNumber,
            location: supplier.location,
            created_at: supplier.createdAt,
        };
    }
}
