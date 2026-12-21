import invalidDateException from "@/exceptions/invalid-date-exceptions";
import { today } from "@/lib/date";
import { dailyStockRepository } from "@/repository/daily-stock-repository";
import { DailyStock, DailyStockBatch, DailyStockQuery, SafeDailyStock, SafeDailyStockCheck } from "@/types/daily-stock";



export class DailyStockService {
    static async getDailyStocks(query: DailyStockQuery): Promise<SafeDailyStock[]> {
        const records = await dailyStockRepository.getDailyStocks(query);
        return records;
    }

    // one item, always for today. created = false when today's record already existed
    static async recordDailyStock(data: DailyStock): Promise<{ record: SafeDailyStock; created: boolean }> {
        const result = await dailyStockRepository.saveStockCheck(today(), true, [data]);
        return result.records[0];
    }

    // a whole stock check; date defaults to today and cannot be in the future
    static async recordStockCheck(data: DailyStockBatch): Promise<SafeDailyStockCheck> {
        const todayDate = today();
        const date = data.date ?? todayDate;
        if (date > todayDate) {
            throw new invalidDateException("date cannot be in the future");
        }

        // only a check for today updates inventory_items.stock and the purchase suggestions
        // (an old count never overwrites newer information)
        const result = await dailyStockRepository.saveStockCheck(date, date === todayDate, data.items);

        const lowStockItems = result.records.map((r) => r.record).filter((r) => r.status === "low_stock");
        return {
            date,
            records_created: result.records.filter((r) => r.created).length,
            records_updated: result.records.filter((r) => !r.created).length,
            low_stock_count: lowStockItems.length,
            low_stock_items: lowStockItems,
            purchase_suggestions_updated: result.suggestionsUpdated,
        };
    }
}
