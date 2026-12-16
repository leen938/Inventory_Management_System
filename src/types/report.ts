import z from "zod";

// GET /reports/expenses query parameters (both required, both days included)
export const expenseReportQueryValidationSchema = z.object({
    start_date: z.iso.date(),
    end_date: z.iso.date(),
}).refine((q) => q.start_date <= q.end_date, {
    message: "start_date must be on or before end_date",
    path: ["end_date"],
});

export type ExpenseReportQuery = z.infer<typeof expenseReportQueryValidationSchema>;

// spec: ExpenseCategory
export type SafeExpenseCategory = {
    category_id: string;
    category_name: string;
    total: string;
    percentage: number;
};

// spec: ExpenseReport
export type SafeExpenseReport = {
    start_date: string;
    end_date: string;
    total_expenses: string;
    total_purchases: number;
    expenses_by_category: SafeExpenseCategory[];
};
