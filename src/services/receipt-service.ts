import notFoundException from "@/exceptions/not-found-exceptions";
import invalidFileException from "@/exceptions/invalid-file-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { detectReceiptFileType } from "@/lib/file-type";
import { purchaseRepository } from "@/repository/purchase-repository";
import { receiptRepository } from "@/repository/receipt-repository";
import { ReceiptQuery, SafeReceipt } from "@/types/receipt";



export class ReceiptService {
    static async getReceipts(query: ReceiptQuery): Promise<SafeReceipt[]> {
        const receipts = await receiptRepository.getReceipts(query);
        return receipts;
    }

    static async getReceiptForPurchase(purchaseId: string): Promise<SafeReceipt> {
        if (!(await purchaseRepository.purchaseExists(purchaseId))) {
            throw new notFoundException("Purchase not found");
        }
        const receipt = await receiptRepository.getReceiptByPurchaseId(purchaseId);
        if (!receipt) {
            throw new notFoundException("This purchase has no receipt");
        }
        return receipt;
    }

    // the stored file itself, for GET /purchases/{purchase_id}/receipt/file
    static async getReceiptFile(purchaseId: string): Promise<{ content: Buffer; contentType: string; fileName: string }> {
        if (!(await purchaseRepository.purchaseExists(purchaseId))) {
            throw new notFoundException("Purchase not found");
        }
        const storedPath = await receiptRepository.getStoredFilePath(purchaseId);
        if (!storedPath) {
            throw new notFoundException("This purchase has no receipt");
        }
        const file = await receiptRepository.readReceiptFile(storedPath);
        if (!file) {
            throw new notFoundException("The receipt file is missing");
        }
        return file;
    }

    // processing_status starts as "pending": OCR is not built yet
    static async uploadReceipt(purchaseId: string, file: File): Promise<SafeReceipt> {
        if (!(await purchaseRepository.purchaseExists(purchaseId))) {
            throw new notFoundException("Purchase not found");
        }
        if (await receiptRepository.getReceiptByPurchaseId(purchaseId)) {
            throw new uniqueException("A receipt already exists for this purchase");
        }

        // the content must really be the type the client says it is (checked from the file's first bytes)
        const content = Buffer.from(await file.arrayBuffer());
        const realType = detectReceiptFileType(content);
        if (!realType) {
            throw new invalidFileException("Invalid receipt file: the content is not a JPEG, PNG or PDF file");
        }
        if (realType !== file.type) {
            throw new invalidFileException(`Invalid receipt file: the content is ${realType}, but the file was sent as ${file.type}`);
        }

        const filePath = await receiptRepository.saveReceiptFile(purchaseId, content, realType);
        try {
            const receipt = await receiptRepository.createReceipt(purchaseId, filePath);
            return receipt;
        } catch (err) {
            // the row was not saved, so do not keep the file either
            await receiptRepository.deleteReceiptFile(filePath);
            throw err;
        }
    }
}
