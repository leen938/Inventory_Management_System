import { InventoryItemService } from "@/services/inventory-item-service";
import { NextResponse } from "next/server";



//GET /api/inventory-items/low-stock => items where stock < min_stock
export async function GET() {
    try {
        const items = await InventoryItemService.getLowStockItems();

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
