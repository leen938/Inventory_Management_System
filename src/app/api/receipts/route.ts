import { errorResponse, parseSearchParams } from "@/lib/http";
import { ReceiptService } from "@/services/receipt-service";
import { receiptQueryValidationSchema } from "@/types/receipt";
import { NextRequest, NextResponse } from "next/server";



//GET /api/receipts?date=&supplier_id=&purchase_id=&limit=&offset= => date is the purchase date
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, receiptQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const receipts = await ReceiptService.getReceipts(query.data);

        return NextResponse.json(receipts, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
