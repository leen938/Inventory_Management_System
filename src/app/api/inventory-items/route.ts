import { errorResponse, parseJsonBody, parseSearchParams } from "@/lib/http";
import { InventoryItemService } from "@/services/inventory-item-service";
import { inventoryItemQueryValidationSchema, inventoryItemValidationSchema } from "@/types/inventory-item";
import { NextRequest, NextResponse } from "next/server";



//GET /api/inventory-items?search=&category_id=&status=&limit=&offset=
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, inventoryItemQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const items = await InventoryItemService.getInventoryItems(query.data);

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/inventory-items => 400 unknown category, 409 same name already in the category
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, inventoryItemValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const item = await InventoryItemService.createInventoryItem(body.data);

        return NextResponse.json(item, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
