import { errorResponse } from "@/lib/http";
import { InventoryItemService } from "@/services/inventory-item-service";
import { NextResponse } from "next/server";



//GET /api/inventory-items/low-stock => every item where stock < min_stock (not paginated: it is the shopping list)
export async function GET() {
    try {
        const items = await InventoryItemService.getLowStockItems();

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
