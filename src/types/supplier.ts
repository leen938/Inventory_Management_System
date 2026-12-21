import z from "zod";
import { searchText, shortText } from "@/lib/limits";
import { paginationSchema } from "@/lib/pagination";
import { SafeSupplierItem } from "@/types/supplier-item";

export const supplierValidationSchema = z.object({
    name: shortText(),
    phone_number: shortText(40).nullable().optional(),
    location: shortText(200).nullable().optional(),
});

// PATCH: every field is optional
export const supplierUpdateValidationSchema = supplierValidationSchema.partial();

// GET /suppliers query parameters
export const supplierQueryValidationSchema = z.object({
    search: searchText,
}).extend(paginationSchema.shape);

export type Supplier = z.infer<typeof supplierValidationSchema>;
export type SupplierUpdate = z.infer<typeof supplierUpdateValidationSchema>;
export type SupplierQuery = z.infer<typeof supplierQueryValidationSchema>;

// spec: Supplier
export type SafeSupplier = {
    id: string;
    name: string;
    phone_number: string | null;
    location: string | null;
    created_at: Date;
};

// spec: SupplierDetails
export type SafeSupplierDetails = SafeSupplier & {
    items: SafeSupplierItem[];
    total_purchases: string;
    last_purchase_date: string | null;
};
