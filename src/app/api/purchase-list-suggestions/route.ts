import { errorResponse, parseJsonBody, parseSearchParams } from "@/lib/http";
import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { purchaseListSuggestionQueryValidationSchema, purchaseListSuggestionValidationSchema } from "@/types/purchase-list-suggestion";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchase-list-suggestions?status=&supplier_id=&limit=&offset=
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, purchaseListSuggestionQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const suggestions = await PurchaseListSuggestionService.getSuggestions(query.data);

        return NextResponse.json(suggestions, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/purchase-list-suggestions => add an item to the purchase list by hand
//409 when the item already has a pending suggestion
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, purchaseListSuggestionValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const suggestion = await PurchaseListSuggestionService.createSuggestion(body.data);

        return NextResponse.json(suggestion, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
