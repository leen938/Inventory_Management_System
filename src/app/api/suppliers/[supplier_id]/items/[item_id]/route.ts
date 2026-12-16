import notFoundException from "@/exceptions/not-found-exceptions";
import { SupplierItemService } from "@/services/supplier-item-service";
import { supplierItemUpdateValidationSchema } from "@/types/supplier-item";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//PATCH /api/suppliers/{supplier_id}/items/{item_id} => change the price or preferred status
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items/[item_id]">) {
    const { supplier_id, item_id } = await ctx.params;

    //validation: ids that are not uuids cannot exist, so 404
    if (!z.uuid().safeParse(supplier_id).success || !z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "This item is not linked to this supplier" }, { status: 404 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsedData = supplierItemUpdateValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const item = await SupplierItemService.updateSupplierItem(supplier_id, item_id, parsedData.data);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//DELETE /api/suppliers/{supplier_id}/items/{item_id} => manager only (proxy.ts); removes only the link
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items/[item_id]">) {
    const { supplier_id, item_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(supplier_id).success || !z.uuid().safeParse(item_id).success) {
        return NextResponse.json({ detail: "This item is not linked to this supplier" }, { status: 404 });
    }

    try {
        await SupplierItemService.deleteSupplierItem(supplier_id, item_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
