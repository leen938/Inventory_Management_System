import z from "zod";

// largest value a DECIMAL(10,3) column can hold
const MAX_QUANTITY = 9999999.999;

export const inventoryItemValidationSchema = z.object({
    name: z.string().trim().min(1),
    category_id: z.uuid(),
    stock: z.number().min(0).max(MAX_QUANTITY),
    min_stock: z.number().min(0).max(MAX_QUANTITY),
    unit: z.string().trim().min(1),
});

// PATCH: every field is optional
export const inventoryItemUpdateValidationSchema = inventoryItemValidationSchema.partial();

// GET /inventory-items query parameters
export const inventoryItemQueryValidationSchema = z.object({
    search: z.string().optional(),
    category_id: z.uuid().optional(),
    status: z.enum(["good", "low_stock"]).optional(),
});

export type InventoryItem = z.infer<typeof inventoryItemValidationSchema>;
export type InventoryItemUpdate = z.infer<typeof inventoryItemUpdateValidationSchema>;
export type InventoryItemQuery = z.infer<typeof inventoryItemQueryValidationSchema>;

// spec: InventoryItem
export type SafeInventoryItem = {
    id: string;
    name: string;
    category_id: string;
    stock: number;
    min_stock: number;
    unit: string;
    last_purchase_date: string | null;
    last_purchase_price: string | null;
    status: "good" | "low_stock";
    created_at: Date;
};

// spec: PriceHistoryEntry
export type SafePriceHistoryEntry = {
    purchase_id: string;
    purchase_date: string;
    supplier_id: string;
    price: string;
};
