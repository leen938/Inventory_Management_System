import { reportRepository } from "@/repository/report-repository";
import { Prisma } from "@/app/generated/prisma/client";
import { ExpenseReportQuery, SafeExpenseReport } from "@/types/report";



export class ReportService {
    // Spending between two dates, in total and per category (the item's own category).
    // A category's total is the sum of its line totals (quantity * price, rounded to 2 decimals),
    // the same way the purchase totals are built, so the categories add up to total_expenses.
    static async getExpenseReport(query: ExpenseReportQuery): Promise<SafeExpenseReport> {
        const purchases = await reportRepository.getPurchasesBetween(query.start_date, query.end_date);

        const totalExpenses = purchases.reduce((sum, p) => sum.plus(p.total), new Prisma.Decimal(0));
        const byCategory = new Map<string, { name: string; total: Prisma.Decimal }>();
        for (const purchase of purchases) {
            for (const line of purchase.lines) {
                const lineTotal = line.quantity.mul(line.price).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
                const current = byCategory.get(line.categoryId) ?? { name: line.categoryName, total: new Prisma.Decimal(0) };
                byCategory.set(line.categoryId, { name: current.name, total: current.total.plus(lineTotal) });
            }
        }

        const expensesByCategory = [...byCategory.entries()]
            .map(([categoryId, category]) => ({
                category_id: categoryId,
                category_name: category.name,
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
            total_purchases: purchases.length,
            expenses_by_category: expensesByCategory,
        };
    }
}
