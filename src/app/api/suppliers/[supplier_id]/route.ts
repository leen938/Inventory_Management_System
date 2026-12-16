import inUseException from "@/exceptions/in-use-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { SupplierService } from "@/services/supplier-service";
import { supplierUpdateValidationSchema } from "@/types/supplier";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/suppliers/{supplier_id} => supplier details (items, total spent, last purchase)
export async function GET(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
    const { supplier_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(supplier_id).success) {
        return NextResponse.json({ detail: "Supplier not found" }, { status: 404 });
    }

    try {
        const supplier = await SupplierService.getSupplierDetails(supplier_id);

        return NextResponse.json(supplier, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//PATCH /api/suppliers/{supplier_id}
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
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

    const parsedData = supplierUpdateValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const supplier = await SupplierService.updateSupplier(supplier_id, parsedData.data);

        return NextResponse.json(supplier, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//DELETE /api/suppliers/{supplier_id} => manager only (proxy.ts)
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
    const { supplier_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(supplier_id).success) {
        return NextResponse.json({ detail: "Supplier not found" }, { status: 404 });
    }

    try {
        await SupplierService.deleteSupplier(supplier_id);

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
