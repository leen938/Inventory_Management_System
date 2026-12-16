import z from "zod";

// spec Money: a decimal string, never a float. DECIMAL(10,2) holds at most 8 digits before the point
const money = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, "must be a money amount as a string, like \"4.10\"");

export const supplierItemValidationSchema = z.object({
    inventory_item_id: z.uuid(),
    price: money,
    is_preferred: z.boolean().default(false),
});

// PATCH: written out (not .partial()) so a missing is_preferred is not reset to the default false
export const supplierItemUpdateValidationSchema = z.object({
    price: money.optional(),
    is_preferred: z.boolean().optional(),
});

export type SupplierItem = z.infer<typeof supplierItemValidationSchema>;
export type SupplierItemUpdate = z.infer<typeof supplierItemUpdateValidationSchema>;

// spec: SupplierItem
export type SafeSupplierItem = {
    inventory_item_id: string;
    item_name: string;
    supplier_id: string;
    price: string;
    is_preferred: boolean;
};
