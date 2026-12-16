import { DashboardService } from "@/services/dashboard-service";
import { NextResponse } from "next/server";



//GET /api/dashboard => counts, spending and recent activity
export async function GET() {
    try {
        const dashboard = await DashboardService.getDashboard();

        return NextResponse.json(dashboard, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
