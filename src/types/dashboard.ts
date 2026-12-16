// spec: PurchaseSummary
export type SafePurchaseSummary = {
    id: string;
    supplier_name: string;
    purchase_date: string;
    total: string;
};

// spec: PriceChange
export type SafePriceChange = {
    inventory_item_id: string;
    item_name: string;
    previous_price: string;
    current_price: string;
    percentage_change: number;
};

// spec: Dashboard
export type SafeDashboard = {
    total_inventory_items: number;
    low_stock_items: number;
    pending_purchase_suggestions: number;
    today_spending: string;
    weekly_spending: string;
    monthly_spending: string;
    recent_purchases: SafePurchaseSummary[];
    recent_price_changes: SafePriceChange[];
};
