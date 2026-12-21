import { addDays, today } from "@/lib/date";
import { dashboardRepository } from "@/repository/dashboard-repository";
import { Prisma } from "@/app/generated/prisma/client";
import { SafeDashboard, SafePriceChange } from "@/types/dashboard";

const RECENT_PURCHASES = 5;
const RECENT_PRICE_CHANGES = 5;



export class DashboardService {
    // "today" is in the restaurant's timezone (see lib/date.ts).
    // weekly = the last 7 days including today; monthly = the current calendar month.
    static async getDashboard(): Promise<SafeDashboard> {
        const todayDate = today();
        const [counts, todaySpending, weeklySpending, monthlySpending, recentPurchases, lines] = await Promise.all([
            dashboardRepository.getCounts(),
            dashboardRepository.getSpending(todayDate, todayDate),
            dashboardRepository.getSpending(addDays(todayDate, -6), todayDate),
            dashboardRepository.getSpending(`${todayDate.slice(0, 8)}01`, todayDate),
            dashboardRepository.getRecentPurchases(RECENT_PURCHASES),
            dashboardRepository.getLatestTwoPurchaseLinesPerItem(),
        ]);

        return {
            total_inventory_items: counts.inventoryItems,
            low_stock_items: counts.lowStockItems,
            pending_purchase_suggestions: counts.pendingSuggestions,
            today_spending: todaySpending.toFixed(2),
            weekly_spending: weeklySpending.toFixed(2),
            monthly_spending: monthlySpending.toFixed(2),
            recent_purchases: recentPurchases,
            recent_price_changes: DashboardService.findPriceChanges(lines),
        };
    }

    // A price change = an item's latest purchase price compared with its previous purchase price,
    // only when they differ. Lines come newest first, so the newest changes come first too.
    static findPriceChanges(lines: { inventoryItemId: string; itemName: string; price: Prisma.Decimal }[]): SafePriceChange[] {
        const pricesByItem = new Map<string, { itemName: string; prices: Prisma.Decimal[] }>();
        for (const line of lines) {
            const entry = pricesByItem.get(line.inventoryItemId) ?? { itemName: line.itemName, prices: [] };
            if (entry.prices.length < 2) {
                entry.prices.push(line.price);
            }
            pricesByItem.set(line.inventoryItemId, entry);
        }

        const changes: SafePriceChange[] = [];
        for (const [itemId, { itemName, prices }] of pricesByItem) {
            const [current, previous] = prices;
            if (!previous || current.equals(previous)) {
                continue;
            }
            changes.push({
                inventory_item_id: itemId,
                item_name: itemName,
                previous_price: previous.toFixed(2),
                current_price: current.toFixed(2),
                // a previous price of 0 has no meaningful percentage, so 0 is returned
                percentage_change: previous.isZero()
                    ? 0
                    : current.minus(previous).div(previous).mul(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toNumber(),
            });
        }
        return changes.slice(0, RECENT_PRICE_CHANGES);
    }
}
