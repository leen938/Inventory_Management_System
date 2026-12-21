import { errorResponse } from "@/lib/http";
import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { NextResponse } from "next/server";



//POST /api/purchase-list-suggestions/generate => suggestions for every item with stock < min_stock
//returns the suggestions that were created or updated
export async function POST() {
    try {
        const suggestions = await PurchaseListSuggestionService.generateSuggestions();

        return NextResponse.json(suggestions, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
