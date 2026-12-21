import { errorResponse, parseSearchParams, requireManager } from "@/lib/http";
import { ReportService } from "@/services/report-service";
import { expenseReportQueryValidationSchema } from "@/types/report";
import { NextRequest, NextResponse } from "next/server";



//GET /api/reports/expenses?start_date=&end_date= => manager only (proxy.ts, checked again here)
export async function GET(request: NextRequest) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    // 400 "Invalid date range" when a date is missing/invalid or start_date > end_date
    const query = parseSearchParams(request, expenseReportQueryValidationSchema, "Invalid date range: ");
    if (query.response) {
        return query.response;
    }

    try {
        const report = await ReportService.getExpenseReport(query.data);

        return NextResponse.json(report, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
