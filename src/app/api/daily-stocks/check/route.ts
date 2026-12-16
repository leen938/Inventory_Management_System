import invalidDateException from "@/exceptions/invalid-date-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { DailyStockService } from "@/services/daily-stock-service";
import { dailyStockBatchValidationSchema } from "@/types/daily-stock";
import { NextRequest, NextResponse } from "next/server";



//POST /api/daily-stocks/check => a whole stock check in one transaction
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = dailyStockBatchValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const result = await DailyStockService.recordStockCheck(parsedData.data);

        return NextResponse.json(result, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof invalidDateException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
