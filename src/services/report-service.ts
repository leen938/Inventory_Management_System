import { reportRepository } from "@/repository/report-repository";
import { Prisma } from "@/app/generated/prisma/client";
import { ExpenseReportQuery, SafeExpenseReport } from "@/types/report";



export class ReportService {
    // Spending between two dates, in total and per category (the item's own category).
    // Both total_expenses and every category total are sums of the same rounded line totals
    // (see report-repository.ts), so the categories always add up to total_expenses exactly, to the cent.
    static async getExpenseReport(query: ExpenseReportQuery): Promise<SafeExpenseReport> {
        const [categories, totalPurchases] = await Promise.all([
            reportRepository.getCategoryTotalsBetween(query.start_date, query.end_date),
            reportRepository.countPurchasesBetween(query.start_date, query.end_date),
        ]);

        const totalExpenses = categories.reduce((sum, category) => sum.plus(category.total), new Prisma.Decimal(0));

        const expensesByCategory = categories
            .map((category) => ({
                category_id: category.categoryId,
                category_name: category.categoryName,
                total: category.total.toFixed(2),
                percentage: totalExpenses.isZero()
                    ? 0
                    : category.total.div(totalExpenses).mul(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber(),
            }))
            .sort((a, b) => Number(b.total) - Number(a.total));

        return {
            start_date: query.start_date,
            end_date: query.end_date,
            total_expenses: totalExpenses.toFixed(2),
            total_purchases: totalPurchases,
            expenses_by_category: expensesByCategory,
        };
    }
}
