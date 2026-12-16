import z from "zod";

// the uploaded file: a photo or a PDF, at most 10 MB
export const receiptFileValidationSchema = z.file()
    .min(1)
    .max(10 * 1024 * 1024)
    .mime(["image/jpeg", "image/png", "application/pdf"]);

// GET /receipts query parameters (date = the purchase date)
export const receiptQueryValidationSchema = z.object({
    date: z.iso.date().optional(),
    supplier_id: z.uuid().optional(),
    purchase_id: z.uuid().optional(),
});

export type ReceiptQuery = z.infer<typeof receiptQueryValidationSchema>;

// spec: Receipt
export type SafeReceipt = {
    id: string;
    purchase_id: string;
    file: string;
    extracted_text: string | null;
    processing_status: "pending" | "processed" | "failed";
    uploaded_at: Date | null;
};
