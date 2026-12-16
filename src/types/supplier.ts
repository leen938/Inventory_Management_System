import z from "zod";
import { SafeSupplierItem } from "@/types/supplier-item";

export const supplierValidationSchema = z.object({
    name: z.string().trim().min(1),
    phone_number: z.string().trim().min(1).nullable().optional(),
    location: z.string().trim().min(1).nullable().optional(),
});

// PATCH: every field is optional
export const supplierUpdateValidationSchema = supplierValidationSchema.partial();

// GET /suppliers query parameters
export const supplierQueryValidationSchema = z.object({
    search: z.string().optional(),
});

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
