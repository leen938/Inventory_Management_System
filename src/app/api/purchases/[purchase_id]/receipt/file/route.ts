import { errorJson, errorResponse, isUuid } from "@/lib/http";
import { ReceiptService } from "@/services/receipt-service";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchases/{purchase_id}/receipt/file => the receipt photo or PDF itself
export async function GET(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]/receipt/file">) {
    const { purchase_id } = await ctx.params;
    // an id that is not a uuid cannot exist, so 404
    if (!isUuid(purchase_id)) {
        return errorJson("Purchase not found", 404);
    }

    try {
        const file = await ReceiptService.getReceiptFile(purchase_id);

        return new NextResponse(new Uint8Array(file.content), {
            status: 200,
            headers: {
                "Content-Type": file.contentType,
                "Content-Disposition": `inline; filename="${file.fileName}"`,
                // the browser must use Content-Type as sent and never guess another type from the bytes
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (err) {
        return errorResponse(err);
    }
}
