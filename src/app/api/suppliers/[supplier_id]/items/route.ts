import { errorJson, errorResponse, isUuid, parseJsonBody } from "@/lib/http";
import { SupplierItemService } from "@/services/supplier-item-service";
import { supplierItemValidationSchema } from "@/types/supplier-item";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404
const NOT_FOUND = "Supplier not found";



//GET /api/suppliers/{supplier_id}/items => the inventory items this supplier sells
export async function GET(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items">) {
    const { supplier_id } = await ctx.params;
    if (!isUuid(supplier_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        const items = await SupplierItemService.getSupplierItems(supplier_id);

        return NextResponse.json(items, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/suppliers/{supplier_id}/items => link an inventory item to the supplier (409 if already linked)
export async function POST(request: NextRequest, ctx: RouteContext<"/api/suppliers/[supplier_id]/items">) {
    const { supplier_id } = await ctx.params;
    if (!isUuid(supplier_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, supplierItemValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const item = await SupplierItemService.createSupplierItem(supplier_id, body.data);

        return NextResponse.json(item, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
