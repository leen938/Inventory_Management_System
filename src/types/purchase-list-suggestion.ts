import z from "zod";
import { MAX_QUANTITY } from "@/lib/limits";
import { paginationSchema } from "@/lib/pagination";

export const purchaseListSuggestionValidationSchema = z.object({
    inventory_item_id: z.uuid(),
    supplier_id: z.uuid().nullable().optional(),
    suggested_quantity: z.number().positive().max(MAX_QUANTITY),
});

export const purchaseListSuggestionUpdateValidationSchema = z.object({
    supplier_id: z.uuid().nullable().optional(),
    // same rule as when creating: a suggestion to buy 0 makes no sense
    suggested_quantity: z.number().positive().max(MAX_QUANTITY).optional(),
    status: z.enum(["pending", "purchased"]).optional(),
});

// GET /purchase-list-suggestions query parameters
export const purchaseListSuggestionQueryValidationSchema = z.object({
    status: z.enum(["pending", "purchased"]).optional(),
    supplier_id: z.uuid().optional(),
}).extend(paginationSchema.shape);

export type PurchaseListSuggestion = z.infer<typeof purchaseListSuggestionValidationSchema>;
export type PurchaseListSuggestionUpdate = z.infer<typeof purchaseListSuggestionUpdateValidationSchema>;
export type PurchaseListSuggestionQuery = z.infer<typeof purchaseListSuggestionQueryValidationSchema>;

// spec: PurchaseListSuggestionItem
export type SafePurchaseListSuggestion = {
    id: string;
    inventory_item_id: string;
    item_name: string;
    supplier_id: string | null;
    current_stock: number;
    min_stock: number;
    suggested_quantity: number;
    unit: string;
    status: "pending" | "purchased";
    created_at: Date;
};
