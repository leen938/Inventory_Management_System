import { errorJson, errorResponse, isUuid, parseSearchParams } from "@/lib/http";
import { InventoryItemService } from "@/services/inventory-item-service";
import { priceHistoryQueryValidationSchema } from "@/types/inventory-item";
import { NextRequest, NextResponse } from "next/server";



//GET /api/inventory-items/{item_id}/price-history?limit=&offset= => past purchase prices, newest first
export async function GET(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]/price-history">) {
    const { item_id } = await ctx.params;
    // an id that is not a uuid cannot exist, so 404
    if (!isUuid(item_id)) {
        return errorJson("Inventory item not found", 404);
    }

    const query = parseSearchParams(request, priceHistoryQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const history = await InventoryItemService.getPriceHistory(item_id, query.data);

        return NextResponse.json(history, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
