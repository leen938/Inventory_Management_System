import { errorJson, errorResponse, parseJsonBody, parseSearchParams } from "@/lib/http";
import { PurchaseService } from "@/services/purchase-service";
import { purchaseQueryValidationSchema, purchaseValidationSchema } from "@/types/purchase";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchases?purchase_date=&start_date=&end_date=&supplier_id=&limit=&offset=
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, purchaseQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const purchases = await PurchaseService.getPurchases(query.data);

        return NextResponse.json(purchases, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/purchases => record a completed purchase (user_id = the logged-in user)
//404 = unknown supplier or item, 400 = bad input or amounts too large
export async function POST(request: NextRequest) {
    // set by proxy.ts from the verified login token (a client-sent value is removed there)
    const userId = request.headers.get("x-user-id");
    if (!userId) {
        return errorJson("Authentication required", 401);
    }

    const body = await parseJsonBody(request, purchaseValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const purchase = await PurchaseService.createPurchase(userId, body.data);

        return NextResponse.json(purchase, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
