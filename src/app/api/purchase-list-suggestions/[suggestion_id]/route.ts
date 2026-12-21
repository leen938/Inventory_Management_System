import { errorJson, errorResponse, isUuid, parseJsonBody, requireManager } from "@/lib/http";
import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { purchaseListSuggestionUpdateValidationSchema } from "@/types/purchase-list-suggestion";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404
const NOT_FOUND = "Purchase list suggestion not found";



//PATCH /api/purchase-list-suggestions/{suggestion_id} => quantity, supplier or status
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/purchase-list-suggestions/[suggestion_id]">) {
    const { suggestion_id } = await ctx.params;
    if (!isUuid(suggestion_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, purchaseListSuggestionUpdateValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const suggestion = await PurchaseListSuggestionService.updateSuggestion(suggestion_id, body.data);

        return NextResponse.json(suggestion, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//DELETE /api/purchase-list-suggestions/{suggestion_id} => manager only
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/purchase-list-suggestions/[suggestion_id]">) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const { suggestion_id } = await ctx.params;
    if (!isUuid(suggestion_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        await PurchaseListSuggestionService.deleteSuggestion(suggestion_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return errorResponse(err);
    }
}
