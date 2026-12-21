import { errorResponse, parseJsonBody, parseSearchParams } from "@/lib/http";
import { DailyStockService } from "@/services/daily-stock-service";
import { dailyStockQueryValidationSchema, dailyStockValidationSchema } from "@/types/daily-stock";
import { NextRequest, NextResponse } from "next/server";



//GET /api/daily-stocks?date=&category_id=&limit=&offset=
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, dailyStockQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const records = await DailyStockService.getDailyStocks(query.data);

        return NextResponse.json(records, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/daily-stocks => count one item for today
//201 = new record, 200 = today's record already existed and was updated
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, dailyStockValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const result = await DailyStockService.recordDailyStock(body.data);

        return NextResponse.json(result.record, { status: result.created ? 201 : 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
