import z from "zod";
import { MAX_PURCHASE_LINES, MAX_QUANTITY, money } from "@/lib/limits";
import { paginationSchema } from "@/lib/pagination";
import { SafeReceipt } from "@/types/receipt";

export const purchaseValidationSchema = z.object({
    supplier_id: z.uuid(),
    purchase_date: z.iso.date(),
    items: z.array(z.object({
        inventory_item_id: z.uuid(),
        quantity: z.number().positive().max(MAX_QUANTITY),
        price: money,
    })).min(1).max(MAX_PURCHASE_LINES)
        // the database stores one line per item per purchase
        .refine((items) => new Set(items.map((i) => i.inventory_item_id)).size === items.length, "Each inventory_item_id may appear only once"),
});

// GET /purchases query parameters
export const purchaseQueryValidationSchema = z.object({
    purchase_date: z.iso.date().optional(),
    start_date: z.iso.date().optional(),
    end_date: z.iso.date().optional(),
    supplier_id: z.uuid().optional(),
}).extend(paginationSchema.shape).refine((q) => !q.start_date || !q.end_date || q.start_date <= q.end_date, {
    message: "start_date must be on or before end_date",
    path: ["end_date"],
});

export type Purchase = z.infer<typeof purchaseValidationSchema>;
export type PurchaseQuery = z.infer<typeof purchaseQueryValidationSchema>;

// spec: PurchaseItem
export type SafePurchaseItem = {
    inventory_item_id: string;
    item_name: string;
    quantity: number;
    price: string;
    line_total: string;
};

// spec: Purchase
export type SafePurchase = {
    id: string;
    supplier_id: string;
    supplier_name: string;
    user_id: string;
    purchase_date: string;
    total: string;
    items: SafePurchaseItem[];
    receipt: SafeReceipt | null;
    created_at: Date;
};
