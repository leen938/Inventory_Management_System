import { errorJson, errorResponse, isUuid, parseJsonBody, requireManager } from "@/lib/http";
import { SupplierService } from "@/services/supplier-service";
import { supplierUpdateValidationSchema } from "@/types/supplier";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404
const NOT_FOUND = "Supplier not found";



//GET /api/suppliers/{supplier_id} => supplier details (items, total spent, last purchase)
export async function GET(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
    const { supplier_id } = await ctx.params;
    if (!isUuid(supplier_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        const supplier = await SupplierService.getSupplierDetails(supplier_id);

        return NextResponse.json(supplier, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//PATCH /api/suppliers/{supplier_id}
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
    const { supplier_id } = await ctx.params;
    if (!isUuid(supplier_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, supplierUpdateValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const supplier = await SupplierService.updateSupplier(supplier_id, body.data);

        return NextResponse.json(supplier, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//DELETE /api/suppliers/{supplier_id} => manager only; 409 when it has purchases
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]">) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const { supplier_id } = await ctx.params;
    if (!isUuid(supplier_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        await SupplierService.deleteSupplier(supplier_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return errorResponse(err);
    }
}
