import { errorResponse, parseJsonBody } from "@/lib/http";
import { DailyStockService } from "@/services/daily-stock-service";
import { dailyStockBatchValidationSchema } from "@/types/daily-stock";
import { NextRequest, NextResponse } from "next/server";



//POST /api/daily-stocks/check => a whole stock check in one transaction
//400 = future date or bad input, 404 = an unknown inventory item (nothing is saved then)
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, dailyStockBatchValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const result = await DailyStockService.recordStockCheck(body.data);

        return NextResponse.json(result, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
