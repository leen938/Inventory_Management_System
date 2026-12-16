import invalidAmountException from "@/exceptions/invalid-amount-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { purchaseRepository } from "@/repository/purchase-repository";
import { Prisma } from "@/app/generated/prisma/client";
import { Purchase, PurchaseQuery, SafePurchase } from "@/types/purchase";

// largest value a DECIMAL(10,2) column can hold
const MAX_TOTAL = new Prisma.Decimal("99999999.99");



export class PurchaseService {
    static async getPurchases(query: PurchaseQuery): Promise<SafePurchase[]> {
        const purchases = await purchaseRepository.getPurchases(query);
        return purchases;
    }

    static async getPurchaseById(id: string): Promise<SafePurchase> {
        const purchase = await purchaseRepository.getPurchaseById(id);
        if (!purchase) {
            throw new notFoundException("Purchase not found");
        }
        return purchase;
    }

    // spec: line_total = quantity * price rounded to 2 decimals; total = sum of the line totals.
    // All money math uses decimals, never floats.
    static async createPurchase(userId: string, data: Purchase): Promise<SafePurchase> {
        const lines = data.items.map((item) => ({
            inventoryItemId: item.inventory_item_id,
            // quantities are stored with 3 decimals, so round first and use the stored value
            quantity: new Prisma.Decimal(item.quantity).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP),
            price: new Prisma.Decimal(item.price),
        }));
        const total = lines.reduce(
            (sum, line) => sum.plus(line.quantity.mul(line.price).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)),
            new Prisma.Decimal(0),
        );
        if (total.greaterThan(MAX_TOTAL)) {
            throw new invalidAmountException("The purchase total is too large");
        }

        const purchase = await purchaseRepository.createPurchase(userId, {
            supplierId: data.supplier_id,
            purchaseDate: data.purchase_date,
            total,
            lines,
        });
        return purchase;
    }
}
