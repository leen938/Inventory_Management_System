import notFoundException from "@/exceptions/not-found-exceptions";
import { supplierRepository } from "@/repository/supplier-repository";
import { SafeSupplier, SafeSupplierDetails, Supplier, SupplierQuery, SupplierUpdate } from "@/types/supplier";



export class SupplierService {
    static async getSuppliers(query: SupplierQuery): Promise<SafeSupplier[]> {
        const suppliers = await supplierRepository.getSuppliers(query);
        return suppliers;
    }

    static async getSupplierDetails(id: string): Promise<SafeSupplierDetails> {
        const supplier = await supplierRepository.getSupplierDetails(id);
        if (!supplier) {
            throw new notFoundException("Supplier not found");
        }
        return supplier;
    }

    static async createSupplier(data: Supplier): Promise<SafeSupplier> {
        const supplier = await supplierRepository.createSupplier(data);
        return supplier;
    }

    static async updateSupplier(id: string, data: SupplierUpdate): Promise<SafeSupplier> {
        const supplier = await supplierRepository.updateSupplier(id, data);
        return supplier;
    }

    static async deleteSupplier(id: string): Promise<void> {
        await supplierRepository.deleteSupplier(id);
    }
}
