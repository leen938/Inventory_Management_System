import invalidReferenceException from "@/exceptions/invalid-reference-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { InventoryItemService } from "@/services/inventory-item-service";
import { inventoryItemQueryValidationSchema, inventoryItemValidationSchema } from "@/types/inventory-item";
import { NextRequest, NextResponse } from "next/server";



//GET /api/inventory-items?search=&category_id=&status=
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = inventoryItemQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const items = await InventoryItemService.getInventoryItems(parsedQuery.data);

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/inventory-items
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = inventoryItemValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const item = await InventoryItemService.createInventoryItem(parsedData.data);

        return NextResponse.json(item, { status: 201 });
    } catch (err) {
        console.error(err);
        if (err instanceof invalidReferenceException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        if (err instanceof uniqueException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
