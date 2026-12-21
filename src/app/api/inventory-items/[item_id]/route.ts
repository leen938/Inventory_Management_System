import { errorJson, errorResponse, isUuid, parseJsonBody, requireManager } from "@/lib/http";
import { InventoryItemService } from "@/services/inventory-item-service";
import { inventoryItemUpdateValidationSchema } from "@/types/inventory-item";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404
const NOT_FOUND = "Inventory item not found";



//GET /api/inventory-items/{item_id}
export async function GET(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const { item_id } = await ctx.params;
    if (!isUuid(item_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        const item = await InventoryItemService.getInventoryItemById(item_id);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//PATCH /api/inventory-items/{item_id}
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const { item_id } = await ctx.params;
    if (!isUuid(item_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, inventoryItemUpdateValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const item = await InventoryItemService.updateInventoryItem(item_id, body.data);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//DELETE /api/inventory-items/{item_id} => manager only; 409 while purchases, stock records etc. use it
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const { item_id } = await ctx.params;
    if (!isUuid(item_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        await InventoryItemService.deleteInventoryItem(item_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return errorResponse(err);
    }
}
