import { errorJson, errorResponse, isUuid, parseJsonBody, requireManager } from "@/lib/http";
import { SupplierItemService } from "@/services/supplier-item-service";
import { supplierItemUpdateValidationSchema } from "@/types/supplier-item";
import { NextRequest, NextResponse } from "next/server";

// ids that are not uuids cannot exist, so 404
const NOT_FOUND = "This item is not linked to this supplier";



//PATCH /api/suppliers/{supplier_id}/items/{item_id} => change the price or preferred status
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items/[item_id]">) {
    const { supplier_id, item_id } = await ctx.params;
    if (!isUuid(supplier_id) || !isUuid(item_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, supplierItemUpdateValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const item = await SupplierItemService.updateSupplierItem(supplier_id, item_id, body.data);

        return NextResponse.json(item, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//DELETE /api/suppliers/{supplier_id}/items/{item_id} => manager only; removes only the link
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items/[item_id]">) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const { supplier_id, item_id } = await ctx.params;
    if (!isUuid(supplier_id) || !isUuid(item_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        await SupplierItemService.deleteSupplierItem(supplier_id, item_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return errorResponse(err);
    }
}
