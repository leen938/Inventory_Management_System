import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { SupplierItemService } from "@/services/supplier-item-service";
import { supplierItemValidationSchema } from "@/types/supplier-item";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/suppliers/{supplier_id}/items => the inventory items this supplier sells
export async function GET(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items">) {
    const { supplier_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(supplier_id).success) {
        return NextResponse.json({ detail: "Supplier not found" }, { status: 404 });
    }

    try {
        const items = await SupplierItemService.getSupplierItems(supplier_id);

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/suppliers/{supplier_id}/items => link an inventory item to the supplier
export async function POST(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items">) {
    const { supplier_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(supplier_id).success) {
        return NextResponse.json({ detail: "Supplier not found" }, { status: 404 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsedData = supplierItemValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const item = await SupplierItemService.createSupplierItem(supplier_id, parsedData.data);

        return NextResponse.json(item, { status: 201 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof uniqueException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
