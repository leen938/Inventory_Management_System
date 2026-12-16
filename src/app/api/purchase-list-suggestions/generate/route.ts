import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { NextResponse } from "next/server";



//POST /api/purchase-list-suggestions/generate => suggestions for every item with stock < min_stock
//returns the suggestions that were created or updated
export async function POST() {
    try {
        const suggestions = await PurchaseListSuggestionService.generateSuggestions();

        return NextResponse.json(suggestions, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
