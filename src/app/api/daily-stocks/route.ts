import notFoundException from "@/exceptions/not-found-exceptions";
import { DailyStockService } from "@/services/daily-stock-service";
import { dailyStockQueryValidationSchema, dailyStockValidationSchema } from "@/types/daily-stock";
import { NextRequest, NextResponse } from "next/server";



//GET /api/daily-stocks?date=&category_id=
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = dailyStockQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const records = await DailyStockService.getDailyStocks(parsedQuery.data);

        return NextResponse.json(records, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/daily-stocks => count one item for today
//201 = new record, 200 = today's record already existed and was updated
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = dailyStockValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const result = await DailyStockService.recordDailyStock(parsedData.data);

        return NextResponse.json(result.record, { status: result.created ? 201 : 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
