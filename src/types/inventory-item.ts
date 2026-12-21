import z from "zod";
import { MAX_QUANTITY, searchText, shortText } from "@/lib/limits";
import { paginationSchema } from "@/lib/pagination";

export const inventoryItemValidationSchema = z.object({
    name: shortText(),
    category_id: z.uuid(),
    stock: z.number().min(0).max(MAX_QUANTITY),
    min_stock: z.number().min(0).max(MAX_QUANTITY),
    unit: shortText(20),
});

// PATCH: every field is optional
export const inventoryItemUpdateValidationSchema = inventoryItemValidationSchema.partial();

// GET /inventory-items query parameters
export const inventoryItemQueryValidationSchema = z.object({
    search: searchText,
    category_id: z.uuid().optional(),
    status: z.enum(["good", "low_stock"]).optional(),
}).extend(paginationSchema.shape);

// GET /inventory-items/{item_id}/price-history query parameters
export const priceHistoryQueryValidationSchema = paginationSchema;

export type InventoryItem = z.infer<typeof inventoryItemValidationSchema>;
export type InventoryItemUpdate = z.infer<typeof inventoryItemUpdateValidationSchema>;
export type InventoryItemQuery = z.infer<typeof inventoryItemQueryValidationSchema>;
export type PriceHistoryQuery = z.infer<typeof priceHistoryQueryValidationSchema>;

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
