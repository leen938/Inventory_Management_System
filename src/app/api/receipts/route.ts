import { ReceiptService } from "@/services/receipt-service";
import { receiptQueryValidationSchema } from "@/types/receipt";
import { NextRequest, NextResponse } from "next/server";



//GET /api/receipts?date=&supplier_id=&purchase_id= => date is the purchase date
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = receiptQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const receipts = await ReceiptService.getReceipts(parsedQuery.data);

        return NextResponse.json(receipts, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
