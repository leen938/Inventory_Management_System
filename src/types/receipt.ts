import z from "zod";
import { paginationSchema } from "@/lib/pagination";

// the uploaded file: a photo or a PDF, at most 10 MB
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;
export const receiptFileValidationSchema = z.file()
    .min(1)
    .max(MAX_RECEIPT_BYTES)
    .mime(["image/jpeg", "image/png", "application/pdf"]);

// GET /receipts query parameters (date = the purchase date)
export const receiptQueryValidationSchema = z.object({
    date: z.iso.date().optional(),
    supplier_id: z.uuid().optional(),
    purchase_id: z.uuid().optional(),
}).extend(paginationSchema.shape);

export type ReceiptQuery = z.infer<typeof receiptQueryValidationSchema>;

// spec: Receipt
export type SafeReceipt = {
    id: string;
    purchase_id: string;
    file: string; // download address: /api/purchases/{purchase_id}/receipt/file
    extracted_text: string | null;
    processing_status: "pending" | "processed" | "failed";
    uploaded_at: Date | null;
};
