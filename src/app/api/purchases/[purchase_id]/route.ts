import notFoundException from "@/exceptions/not-found-exceptions";
import { PurchaseService } from "@/services/purchase-service";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/purchases/{purchase_id}
export async function GET(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]">) {
    const { purchase_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(purchase_id).success) {
        return NextResponse.json({ detail: "Purchase not found" }, { status: 404 });
    }

    try {
        const purchase = await PurchaseService.getPurchaseById(purchase_id);

        return NextResponse.json(purchase, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
