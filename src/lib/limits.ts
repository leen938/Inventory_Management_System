import z from "zod";

// Input size limits shared by the validation schemas, so one oversized request
// cannot store huge text or start a huge transaction.

// largest value a DECIMAL(10,3) column can hold
export const MAX_QUANTITY = 9999999.999;

// spec Money: a decimal string, never a float. DECIMAL(10,2) holds at most 8 digits before the point
export const money = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/, "must be a money amount as a string, like \"4.10\"");

// required short text: names, units
export const shortText = (max = 120) => z.string().trim().min(1).max(max);

// ?search= text
export const searchText = z.string().trim().max(100).optional();

// most lines in one purchase / items in one stock check
export const MAX_PURCHASE_LINES = 200;
export const MAX_STOCK_CHECK_ITEMS = 1000;
