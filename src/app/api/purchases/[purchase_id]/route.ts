import { errorJson, errorResponse, isUuid } from "@/lib/http";
import { PurchaseService } from "@/services/purchase-service";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchases/{purchase_id}
export async function GET(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]">) {
    const { purchase_id } = await ctx.params;
    // an id that is not a uuid cannot exist, so 404
    if (!isUuid(purchase_id)) {
        return errorJson("Purchase not found", 404);
    }

    try {
        const purchase = await PurchaseService.getPurchaseById(purchase_id);

        return NextResponse.json(purchase, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
