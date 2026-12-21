import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { toDbDate } from "@/lib/date";
import { Prisma, Receipt as ReceiptRow, ReceiptStatus } from "@/app/generated/prisma/client";
import { ReceiptQuery, SafeReceipt } from "@/types/receipt";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// uploaded receipt files live here (outside public/, so they are not served to everyone)
const RECEIPTS_FOLDER = path.join("uploads", "receipts");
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
            orderBy: { uploadedAt: "desc" },
        });
        return receipts.map(receiptRepository.toSafeReceipt);
    }

    static async getReceiptByPurchaseId(purchaseId: string): Promise<SafeReceipt | null> {
        const receipt = await prisma.receipt.findUnique({
            where: { purchaseId },
        });
        return receipt ? receiptRepository.toSafeReceipt(receipt) : null;
    }

    // writes the file to disk and returns its path, for example "uploads/receipts/<purchase id>-<uuid>.pdf"
    // contentType is the type found from the file's bytes (see lib/file-type.ts)
    static async saveReceiptFile(purchaseId: string, content: Buffer, contentType: string): Promise<string> {
        await mkdir(path.join(process.cwd(), RECEIPTS_FOLDER), { recursive: true });
        const relativePath = path.join(RECEIPTS_FOLDER, `${purchaseId}-${randomUUID()}${EXTENSIONS[contentType] ?? ""}`);
        await writeFile(path.join(process.cwd(), relativePath), content);
        return relativePath.split(path.sep).join("/");
    }

    // reads a stored receipt file. null when it does not exist, or when the stored path
    // points outside the receipts folder (a bad path in the database must not expose other files)
    static async readReceiptFile(relativePath: string): Promise<{ content: Buffer; contentType: string; fileName: string } | null> {
        const folder = path.resolve(process.cwd(), RECEIPTS_FOLDER);
        const absolutePath = path.resolve(process.cwd(), relativePath);
        if (!absolutePath.startsWith(folder + path.sep)) {
            return null;
        }
        const contentType = Object.keys(EXTENSIONS).find((type) => EXTENSIONS[type] === path.extname(absolutePath).toLowerCase());
        if (!contentType) {
            return null;
        }
        try {
            const content = await readFile(absolutePath);
            return { content, contentType, fileName: path.basename(absolutePath) };
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code === "ENOENT") {
                return null;
            }
            throw err;
        }
    }

    static async deleteReceiptFile(relativePath: string): Promise<void> {
        await rm(path.join(process.cwd(), relativePath), { force: true });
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

    // database row -> the spec's Receipt
    static toSafeReceipt(receipt: ReceiptRow): SafeReceipt {
        return {
            id: receipt.id,
            purchase_id: receipt.purchaseId,
            file: receipt.file,
            extracted_text: receipt.extractedText,
            processing_status: receipt.processingStatus === ReceiptStatus.PROCESSED
                ? "processed"
                : receipt.processingStatus === ReceiptStatus.FAILED ? "failed" : "pending",
            uploaded_at: receipt.uploadedAt,
        };
    }
}
