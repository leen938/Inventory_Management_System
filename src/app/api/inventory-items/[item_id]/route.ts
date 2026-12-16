import inUseException from "@/exceptions/in-use-exceptions";
import invalidReferenceException from "@/exceptions/invalid-reference-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { InventoryItemService } from "@/services/inventory-item-service";
import { inventoryItemUpdateValidationSchema } from "@/types/inventory-item";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/inventory-items/{item_id}
export async function GET(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const { item_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "Inventory item not found" }, { status: 404 });
    }

    try {
        const item = await InventoryItemService.getInventoryItemById(item_id);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//PATCH /api/inventory-items/{item_id}
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const { item_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "Inventory item not found" }, { status: 404 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsedData = inventoryItemUpdateValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const item = await InventoryItemService.updateInventoryItem(item_id, parsedData.data);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof invalidReferenceException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        if (err instanceof uniqueException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//DELETE /api/inventory-items/{item_id} => manager only (proxy.ts)
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/inventory-items/[item_id]">) {
    const { item_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "Inventory item not found" }, { status: 404 });
    }

    try {
        await InventoryItemService.deleteInventoryItem(item_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof inUseException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
