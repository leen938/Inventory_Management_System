import notFoundException from "@/exceptions/not-found-exceptions";
import { InventoryItemService } from "@/services/inventory-item-service";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/inventory-items/{item_id}/price-history => past purchase prices, newest first
export async function GET(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]/price-history">) {
    const { item_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "Inventory item not found" }, { status: 404 });
    }

    try {
        const history = await InventoryItemService.getPriceHistory(item_id);

        return NextResponse.json(history, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
