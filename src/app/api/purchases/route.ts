import invalidAmountException from "@/exceptions/invalid-amount-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { PurchaseService } from "@/services/purchase-service";
import { purchaseQueryValidationSchema, purchaseValidationSchema } from "@/types/purchase";
import { NextRequest, NextResponse } from "next/server";



//GET /api/purchases?purchase_date=&start_date=&end_date=&supplier_id=
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = purchaseQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const purchases = await PurchaseService.getPurchases(parsedQuery.data);

        return NextResponse.json(purchases, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/purchases => record a completed purchase (user_id = the logged-in user)
export async function POST(request: NextRequest) {
    // set by proxy.ts from the login token
    const userId = request.headers.get("x-user-id");
    if (!userId) {
        return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = purchaseValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const purchase = await PurchaseService.createPurchase(userId, parsedData.data);

        return NextResponse.json(purchase, { status: 201 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof invalidAmountException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
