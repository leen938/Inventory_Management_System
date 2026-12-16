import { ReportService } from "@/services/report-service";
import { expenseReportQueryValidationSchema } from "@/types/report";
import { NextRequest, NextResponse } from "next/server";



//GET /api/reports/expenses?start_date=&end_date= => manager only (proxy.ts)
export async function GET(request: NextRequest) {
    //validation (400 "Invalid date range" when a date is missing/invalid or start_date > end_date)
    const parsedQuery = expenseReportQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail: `Invalid date range: ${detail}` }, { status: 400 });
    }

    try {
        const report = await ReportService.getExpenseReport(parsedQuery.data);

        return NextResponse.json(report, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
