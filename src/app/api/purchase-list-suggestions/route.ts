import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { PurchaseListSuggestionService } from "@/services/purchase-list-suggestion-service";
import { purchaseListSuggestionQueryValidationSchema, purchaseListSuggestionValidationSchema } from "@/types/purchase-list-suggestion";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchase-list-suggestions?status=&supplier_id=
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = purchaseListSuggestionQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const suggestions = await PurchaseListSuggestionService.getSuggestions(parsedQuery.data);

        return NextResponse.json(suggestions, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/purchase-list-suggestions => add an item to the purchase list by hand
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = purchaseListSuggestionValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const suggestion = await PurchaseListSuggestionService.createSuggestion(parsedData.data);

        return NextResponse.json(suggestion, { status: 201 });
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
