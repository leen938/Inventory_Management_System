import z from "zod";
import { MAX_QUANTITY, MAX_STOCK_CHECK_ITEMS } from "@/lib/limits";
import { paginationSchema } from "@/lib/pagination";

export const dailyStockValidationSchema = z.object({
    inventory_item_id: z.uuid(),
    current_stock: z.number().min(0).max(MAX_QUANTITY),
});

// POST /daily-stocks/check: a whole stock check in one request
export const dailyStockBatchValidationSchema = z.object({
    date: z.iso.date().optional(),
    items: z.array(dailyStockValidationSchema).min(1).max(MAX_STOCK_CHECK_ITEMS)
        .refine((items) => new Set(items.map((i) => i.inventory_item_id)).size === items.length, "Each inventory_item_id may appear only once"),
});

// GET /daily-stocks query parameters
export const dailyStockQueryValidationSchema = z.object({
    date: z.iso.date().optional(),
    category_id: z.uuid().optional(),
}).extend(paginationSchema.shape);

export type DailyStock = z.infer<typeof dailyStockValidationSchema>;
export type DailyStockBatch = z.infer<typeof dailyStockBatchValidationSchema>;
export type DailyStockQuery = z.infer<typeof dailyStockQueryValidationSchema>;

// spec: DailyStock
export type SafeDailyStock = {
    id: string;
    inventory_item_id: string;
    item_name: string;
    previous_stock: number | null;
    current_stock: number;
    minimum_stock: number;
    unit: string;
    status: "good" | "low_stock";
    date: string;
    created_at: Date;
    updated_at: Date | null;
};

// spec: DailyStockCheckResult
export type SafeDailyStockCheck = {
    date: string;
    records_created: number;
    records_updated: number;
    low_stock_count: number;
    low_stock_items: SafeDailyStock[];
    purchase_suggestions_updated: number;
};
