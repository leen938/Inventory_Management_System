import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { purchaseListSuggestionUpdateValidationSchema } from "@/types/purchase-list-suggestion";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//PATCH /api/purchase-list-suggestions/{suggestion_id} => quantity, supplier or status
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/purchase-list-suggestions/[suggestion_id]">) {
    const { suggestion_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(suggestion_id).success) {
        return NextResponse.json({ detail: "Purchase list suggestion not found" }, { status: 404 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsedData = purchaseListSuggestionUpdateValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const suggestion = await PurchaseListSuggestionService.updateSuggestion(suggestion_id, parsedData.data);

        return NextResponse.json(suggestion, { status: 200 });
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

//DELETE /api/purchase-list-suggestions/{suggestion_id} => manager only (proxy.ts)
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/purchase-list-suggestions/[suggestion_id]">) {
    const { suggestion_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(suggestion_id).success) {
        return NextResponse.json({ detail: "Purchase list suggestion not found" }, { status: 404 });
    }

    try {
        await PurchaseListSuggestionService.deleteSuggestion(suggestion_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
