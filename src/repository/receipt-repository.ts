import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { toDbDate } from "@/lib/date";
import { Prisma, Receipt as ReceiptRow, ReceiptStatus } from "@/app/generated/prisma/client";
import { ReceiptQuery, SafeReceipt } from "@/types/receipt";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// Uploaded receipt files live in <project>/uploads/receipts (outside public/, so they are not served
// to everyone). The database stores "uploads/receipts/<file name>". Paths on disk are always built as
// path.join(process.cwd(), "uploads", "receipts", fileName) from a plain file name: that can never point
// outside the folder, and the build only has to include that one folder.
const STORED_PREFIX = "uploads/receipts/";
const SAFE_FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const EXTENSIONS: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "application/pdf": ".pdf" };



export class receiptRepository {
    static async getReceipts(query: ReceiptQuery): Promise<SafeReceipt[]> {
        const receipts = await prisma.receipt.findMany({
            where: {
                purchaseId: query.purchase_id,
                purchase: {
                    purchaseDate: query.date ? toDbDate(query.date) : undefined,
                    supplierId: query.supplier_id,
                },
            },
            orderBy: [{ uploadedAt: "desc" }, { id: "asc" }],
            take: query.limit,
            skip: query.offset,
        });
        return receipts.map(receiptRepository.toSafeReceipt);
    }

    static async getReceiptByPurchaseId(purchaseId: string): Promise<SafeReceipt | null> {
        const receipt = await prisma.receipt.findUnique({
            where: { purchaseId },
        });
        return receipt ? receiptRepository.toSafeReceipt(receipt) : null;
    }

    // where the purchase's receipt file is stored on disk (never sent to clients), or null without a receipt
    static async getStoredFilePath(purchaseId: string): Promise<string | null> {
        const receipt = await prisma.receipt.findUnique({
            where: { purchaseId },
            select: { file: true },
        });
        return receipt?.file ?? null;
    }

    // writes the file to disk and returns its stored path, for example "uploads/receipts/<purchase id>-<uuid>.pdf"
    // contentType is the type found from the file's bytes (see lib/file-type.ts)
    static async saveReceiptFile(purchaseId: string, content: Buffer, contentType: string): Promise<string> {
        const fileName = `${purchaseId}-${randomUUID()}${EXTENSIONS[contentType] ?? ""}`;
        await mkdir(path.join(process.cwd(), "uploads", "receipts"), { recursive: true });
        await writeFile(path.join(process.cwd(), "uploads", "receipts", fileName), content);
        return STORED_PREFIX + fileName;
    }

    // "uploads/receipts/<file name>" -> the file name, or null for anything else
    // (a bad path in the database must not expose other files)
    static fileNameFromStoredPath(storedPath: string): string | null {
        if (!storedPath.startsWith(STORED_PREFIX)) {
            return null;
        }
        const fileName = storedPath.slice(STORED_PREFIX.length);
        return SAFE_FILE_NAME.test(fileName) ? fileName : null;
    }

    // reads a stored receipt file. null when it does not exist or the stored path is not a receipt file
    static async readReceiptFile(storedPath: string): Promise<{ content: Buffer; contentType: string; fileName: string } | null> {
        const fileName = receiptRepository.fileNameFromStoredPath(storedPath);
        const contentType = fileName && Object.keys(EXTENSIONS).find((type) => EXTENSIONS[type] === path.extname(fileName).toLowerCase());
        if (!fileName || !contentType) {
            return null;
        }
        try {
            const content = await readFile(path.join(process.cwd(), "uploads", "receipts", fileName));
            return { content, contentType, fileName };
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code === "ENOENT") {
                return null;
            }
            throw err;
        }
    }

    static async deleteReceiptFile(storedPath: string): Promise<void> {
        const fileName = receiptRepository.fileNameFromStoredPath(storedPath);
        if (fileName) {
            await rm(path.join(process.cwd(), "uploads", "receipts", fileName), { force: true });
        }
    }

    static async createReceipt(purchaseId: string, filePath: string): Promise<SafeReceipt> {
        try {
            const receipt = await prisma.receipt.create({
                data: {
                    purchaseId,
                    file: filePath,
                    uploadedAt: new Date(),
                },
            });
            return receiptRepository.toSafeReceipt(receipt);
        }
        catch (err) {
            // P2002 = purchase_id is unique: one receipt per purchase
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new uniqueException("A receipt already exists for this purchase");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new notFoundException("Purchase not found");
            }
            throw err;
        }
    }

    // GET route that returns the receipt file itself
    static downloadPath(purchaseId: string): string {
        return `/api/purchases/${purchaseId}/receipt/file`;
    }

    // database row -> the spec's Receipt
    static toSafeReceipt(receipt: ReceiptRow): SafeReceipt {
        return {
            id: receipt.id,
            purchase_id: receipt.purchaseId,
            // the address to download the file from, not the server's own storage path
            file: receiptRepository.downloadPath(receipt.purchaseId),
            extracted_text: receipt.extractedText,
            processing_status: receipt.processingStatus === ReceiptStatus.PROCESSED
                ? "processed"
                : receipt.processingStatus === ReceiptStatus.FAILED ? "failed" : "pending",
            uploaded_at: receipt.uploadedAt,
        };
    }
}
