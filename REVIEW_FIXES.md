# Review fixes — PR #1 "Add Prisma schema, migrations and seed"

Commit: `e96be36` on `prisma-setup`
New migration: `src/prisma/migrations/20261215110235_review_fixes/migration.sql` (the `init` migration is unchanged)

Files changed:
- `src/prisma/schema.prisma`
- `src/prisma/seed.ts`
- the new migration
- `package.json` / `package-lock.json`, which add `bcryptjs` only

---

## 1. Decimal columns had no precision

**What the mistake was**
Every `Decimal` field was declared as plain `Decimal`. Prisma maps that to Postgres `DECIMAL(65,30)`, so every price, total, stock level and quantity was stored with 65 digits, 30 of them after the decimal point.

**Why it's a problem**
- **The API returns noise.** A price of 6.50 comes back as `6.500000000000000000000000000000`, and every client has to format it again.
- **Nothing limits the scale.** A purchase total of `12.3456789` is stored as is, even though money only has cents. Totals can then disagree with what was charged, by fractions of a cent that add up.
- **Nothing limits the size.** A typo such as `stock = 1e40` is accepted silently.

`DECIMAL(10,2)` limits money to 2 decimals (up to 99,999,999.99). `DECIMAL(10,3)` allows kg/L quantities to the gram or millilitre (for example 1.5 L or 0.250 kg).

**What I changed** (`src/prisma/schema.prisma`)
```prisma
// before
stock             Decimal
lastPurchasePrice Decimal?  @map("last_purchase_price")
total             Decimal

// after
stock             Decimal  @db.Decimal(10, 3)
lastPurchasePrice Decimal?  @map("last_purchase_price") @db.Decimal(10, 2)
total             Decimal  @db.Decimal(10, 2)
```
- **`(10, 2)` for money:** `InventoryItem.lastPurchasePrice`, `InventoryItemSupplier.price`, `Purchase.total`, `PurchaseItem.price`
- **`(10, 3)` for amounts:** `InventoryItem.stock`, `InventoryItem.minStock`, `DailyStock.currentStock`, `DailyStock.previousStock`, `PurchaseListSuggestion.suggestedQuantity`, `PurchaseItem.quantity`

The migration changes these with `ALTER COLUMN … SET DATA TYPE DECIMAL(10,x)`, so the existing values are kept.

**How I checked it works**
- `information_schema.columns` reports `(10,2)` on the 4 money columns and `(10,3)` on the 6 quantity columns.
- Casting `1.23456` to the money type gives `1.23`, and `6.5` to the quantity type gives `6.500`.
- After the migration and 3 seed runs, the purchase totals are still exactly **173.25, 46.00 and 35.80**. Recomputing `SUM(quantity * price)` from `purchase_items` gives the same three numbers.

---

## 2. The seed stored passwords as plain text

**What the mistake was**
The seed wrote `password: "seed-demo-password"` straight into `users.password`.

**Why it's a problem**
- **Leaks expose every password.** Anyone with a DB dump, a backup, a log of the row or read access to the Railway DB can see the password. People reuse passwords, so a leak hurts them on other sites too.
- **The future login can't verify it.** Login will check passwords with `bcrypt.compare(input, user.password)`. A plain-text value is not a valid bcrypt hash, so the seeded demo users could never log in.

**What I changed** (`src/prisma/seed.ts`, plus the `bcryptjs` dependency)
```ts
// before
update: { password: "seed-demo-password" },
create: { email: "owner@example.test", password: "seed-demo-password" },

// after
import bcrypt from "bcryptjs";
const SEED_PASSWORD = "seed-demo-password";
const BCRYPT_ROUNDS = 12;
// ...
const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_ROUNDS);
// ...
update: { password: passwordHash },
create: { email: "owner@example.test", password: passwordHash },
```
- **Why `bcryptjs`:** it is pure JS, so it needs no native build on Windows. Its hashes (`$2b$12$…`) use the same format as the native `bcrypt` package, so the login can use either library.
- **Hashed once:** the hash is computed once, before the transaction, so the slow hashing doesn't keep the transaction open.
- **Old rows fixed:** `update` also writes the hash, so the plain-text rows from earlier seed runs got replaced.

**How I checked it works**
For both `owner@example.test` and `buyer@example.test`:
- the stored value starts with `$2b$12$`
- `bcrypt.compare("seed-demo-password", hash)` returns `true`
- the stored value no longer equals the plain text

> Note (outside this PR): the `users` table also has rows created outside the seed, and those passwords are not hashed either. The `POST /api/users` route needs the same `bcrypt.hash` before it creates a user. I'll handle that in the users-API work, not in this schema PR.

---

## 3. Suggestion `status` was a free-form String

**What the mistake was**
`status` was declared as `String @default("PENDING")`, so the database accepted any text. The seed used `"ORDERED"`, while the spec only defines pending and purchased.

**Why it's a problem**
- **Typos are accepted.** A value like `"ORDERD"` or `"purchased"` (lower case) is stored without error. It then matches none of the API's filters, such as `WHERE status = 'PENDING'`, so the suggestion disappears from both the pending and the purchased lists, and no error is ever raised.
- **Seed data contradicts the spec.** The seed already used a value outside the spec (`ORDERED`), which a client that only knows pending/purchased can't handle.

**What I changed**
The only `status` column in the schema is on `PurchaseListSuggestion`; `Purchase` has no status field, so that is where the enum went.

`src/prisma/schema.prisma`:
```prisma
// before
status            String        @default("PENDING")

// after
enum PurchaseStatus {
  PENDING
  PURCHASED
}
status            PurchaseStatus @default(PENDING)
```
`src/prisma/seed.ts`:
```ts
// before
status: "ORDERED",
// after
status: PurchaseStatus.PURCHASED,
```
**Data-safe migration:** Prisma's generated SQL would have **dropped and re-added** the column, which loses every existing status. Prisma warned about this itself: *"The `status` column … would be dropped and recreated. This will lead to data loss."* I edited the new migration to convert the column in place instead:
```sql
ALTER TABLE "purchase_list_suggestions" ALTER COLUMN "status" DROP DEFAULT;
UPDATE "purchase_list_suggestions" SET "status" = 'PURCHASED' WHERE "status" = 'ORDERED';
ALTER TABLE "purchase_list_suggestions" ALTER COLUMN "status" SET DATA TYPE "PurchaseStatus" USING ("status"::"PurchaseStatus");
-- then: ALTER COLUMN "status" SET DEFAULT 'PENDING'
```
If the table holds any other unexpected value, the cast fails and the migration stops; no rows are silently reset to PENDING. The existing `status` index is kept.

**How I checked it works**
- The column type is now `PurchaseStatus`, and `enum_range` returns `{PENDING,PURCHASED}`.
- The existing data survived: 2 rows are `PENDING` and 1 is `PURCHASED` (that one was `ORDERED` before).
- Setting `status = 'ORDERED'` in a rolled-back transaction is rejected by Postgres with `22P02 invalid input value for enum "PurchaseStatus": "ORDERED"`.

---

## 4. Duplicates weren't blocked by the database

**What the mistake was**
The spec returns **409 Conflict** for a second stock entry for the same item on the same day, and for a second item with the same name in the same category. The schema only had plain indexes, `@@index([inventoryItemId, date])` and `@@index([name, categoryId])`, so the database never rejected duplicates.

**Why it's a problem**
Checking in the API first ("does it exist? if not, insert") has a race condition. For example:
1. Two staff members submit today's chicken stock count at the same moment.
2. Both requests run the check and see no row.
3. Both insert, so `daily_stocks` now has two different "today" values for chicken.
4. Stock reports and purchase suggestions then use whichever row a query happens to return.

The same race can create two "Olive oil" items under Pantry, which splits stock and purchase history between them. Only a unique constraint makes the 409 reliable: the API catches Prisma error `P2002` and returns 409.

**What I changed** (`src/prisma/schema.prisma`)
```prisma
// before
@@index([name, categoryId])          // InventoryItem
@@index([inventoryItemId, date])     // DailyStock

// after
@@unique([name, categoryId])         // InventoryItem
@@unique([inventoryItemId, date])    // DailyStock
```
- **Migration:** it drops the two plain indexes and creates `inventory_items_name_category_id_key` and `daily_stocks_inventory_item_id_date_key`. The unique indexes also serve the same lookups.
- **Seed change, `src/prisma/seed.ts`:** the seed's dates are relative to today, and it used to upsert daily stocks by fixed ids. On a later day, it would move the "yesterday" row onto a date that another row still holds, and with the new constraint that would fail. The seed now upserts on the unique key itself:
```ts
// before
await tx.dailyStock.upsert({ where: { id }, update: data, create: { id, ...data } });

// after
await tx.dailyStock.upsert({
  where: { inventoryItemId_date: { inventoryItemId: stock.itemId, date: snapshot.date } },
  update: { currentStock: snapshot.currentStock, previousStock: snapshot.previousStock },
  create: { inventoryItemId: stock.itemId, currentStock: snapshot.currentStock,
            previousStock: snapshot.previousStock, date: snapshot.date },
});
```

**How I checked it works**
- **No existing duplicates:** before migrating, I ran `GROUP BY … HAVING count(*) > 1` on both column pairs, and both returned no rows. That guaranteed the unique indexes could be created.
- **Duplicates are rejected:** inside rolled-back transactions, inserting a second daily stock for an existing (item, date) is rejected with `23505 duplicate key value violates unique constraint "daily_stocks_inventory_item_id_date_key"`. A duplicate item name in the same category is rejected with `23505 … "inventory_items_name_category_id_key"`.
- **Seed idempotent:** row counts were the same after the 2nd and 3rd runs.

---

## 5. `createdAt` was optional with no default

**What the mistake was**
`createdAt` was `DateTime?` with no default on `InventoryItem`, `Supplier`, `PurchaseListSuggestion` and `Purchase`. Every caller had to remember to set it, and could leave it `NULL`.

**Why it's a problem**
The API will create these rows. If an endpoint forgets `createdAt`, the row gets `NULL`, and then:
- A "newest suggestions" list using `ORDER BY created_at DESC` puts those rows **first**, because Postgres sorts NULLs first in descending order.
- A filter like "created this week" (`created_at >= …`) silently leaves them out.
- The response returns `createdAt: null`, which the spec doesn't allow.

**What I changed**
`src/prisma/schema.prisma`:
```prisma
// before
createdAt         DateTime? @map("created_at")

// after
createdAt         DateTime  @default(now()) @map("created_at")
```
**Migration:** it first runs `UPDATE … SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL` on all 4 tables, then `SET NOT NULL` and `SET DEFAULT CURRENT_TIMESTAMP`. Without the backfill, any existing NULL would make the migration fail.

**Seed change:** the seed no longer sets `createdAt: now`; the database default fills it. Re-running the seed also no longer overwrites the original creation time in `update`.

**How I checked it works**
- `information_schema` shows `created_at` as `is_nullable = NO` with `default = CURRENT_TIMESTAMP` on all 4 tables.
- Inserting a supplier without `created_at` in a rolled-back transaction gets a timestamp automatically.
- Before migrating, I confirmed 0 NULL `created_at` rows on each table.

---

## Overall verification

1. **Migration created:** `npx prisma migrate dev --name review-fixes --create-only` can't run in a non-interactive shell; it stops at its data-loss prompt. So I generated the identical SQL with `npx prisma migrate diff --from-config-datasource --to-schema src/prisma/schema.prisma --script`, saved it as `20261215110235_review_fixes`, and made the edits described in points 3 and 5.
2. **Migration applied:** I ran `npx prisma migrate dev`, which replays the migrations against a shadow DB and checks for drift. Output: *"Your database is now in sync with your schema."*
3. **No remaining diff:** `npx prisma migrate diff --from-config-datasource --to-schema …` reports *"No difference detected."*, and `npx prisma migrate status` reports *"2 migrations found … Database schema is up to date!"*
4. **Client regenerated:** `npx prisma generate`.
5. **Seed is idempotent:** I ran `npx prisma db seed` **3 times**; all runs succeeded. The counts after the 2nd and 3rd runs were identical: 2 seed users, 6 categories, 5 items, 3 suppliers, 6 item–supplier links, 3 suggestions, 3 purchases, 5 purchase items and 2 receipts.
   - `daily_stocks` holds 20 rows: 10 for the current yesterday/today, plus 10 left from the November seed run on 2026-11-22/23.
   - Because the seed now upserts by (item, date), it keeps past days' snapshots instead of moving them to new dates.
   - Re-running on the same day adds nothing.
6. **Totals unchanged:** purchase totals are **173.25, 46.00, 35.80**, matching `SUM(quantity × price)` per purchase.
7. **Type check and lint:** `seed.ts` type-checks cleanly with the generated client, and `eslint src/prisma/seed.ts` passes. The repo-wide `tsc --noEmit` failure (`"ignoreDeprecations": "6.0"` in `tsconfig.json`, an older problem) was fixed in a follow-up commit; see below.

---

## Pre-merge check (2026-12-15)

A final full check before merging into `main`. Two checks failed at first; both problems were already there before this PR. They were fixed in separate commits on `prisma-setup`:
- `73be6a9` **Format Prisma schema with prisma format.** Whitespace changes, plus `@@unique` moved above the `@@index` lines. The schema itself didn't change: `migrate diff` against the database still reports "No difference detected".
- `7083244` **Remove invalid ignoreDeprecations from tsconfig.** TypeScript 5.9 rejected `"6.0"` (TS5103), so `tsc --noEmit` stopped before checking anything.

**Steps 3 and 4 ran on a throwaway local database, never on Railway.** The local database is a `prisma dev` server. A temporary Prisma config hard-coded its URL and its shadow-DB URL and did not load `.env`. Railway's row counts were the same before and after.

| # | Check | Result | What I saw |
|---|---|---|---|
| 1a | `npx prisma validate` | ✅ Pass | "The schema at src\prisma\schema.prisma is valid" |
| 1b | `npx prisma format --check` | ✅ Pass (after `73be6a9`) | "All files are formatted correctly!" |
| 2a | `npx prisma generate` | ✅ Pass | Generated Prisma Client 7.10.1 |
| 2b | `npx tsc --noEmit` | ✅ Pass (after `7083244`) | Exit 0, no type errors, including the `PurchaseStatus` enum and the bcrypt code |
| 3 | `prisma migrate reset --force` → `prisma migrate status` (local DB) | ✅ Pass | Applied `20261123141427_init` and `20261215110235_review_fixes` from zero, "Database reset successful"; then "2 migrations found … Database schema is up to date!" |
| 4 | `prisma migrate diff --from-migrations src/prisma/migrations --to-schema src/prisma/schema.prisma` (local shadow DB) | ✅ Pass | "No difference detected." The migrations produce exactly the schema. |
| 5 | Seed twice | ✅ Pass | **Railway:** both runs succeeded, and the counts were identical before and after each run (5 users\*, 6 categories, 5 items, 3 suppliers, 6 links, 20 daily_stocks\*\*, 3 suggestions, 3 purchases, 5 purchase items, 2 receipts). **Fresh local DB:** both runs succeeded with identical counts (2 users, 6, 5, 3, 6, 10 daily_stocks, 3, 3, 5, 2). |
| 6a | Decimal types | ✅ Pass | 4 money columns `numeric(10,2)` and 6 quantity columns `numeric(10,3)`, on both databases |
| 6b | Seed passwords | ✅ Pass | Both seed users have `$2b$12$…` hashes, and `bcrypt.compare("seed-demo-password", hash)` is `true` |
| 6c | Bad status | ✅ Pass | `'ORDERED'` is rejected: `22P02 invalid input value for enum "PurchaseStatus"` |
| 6d | Duplicates | ✅ Pass | (item, date) and (name, category) are both rejected with `23505` on `daily_stocks_inventory_item_id_date_key` / `inventory_items_name_category_id_key` |
| 6e | createdAt default | ✅ Pass | A supplier inserted without `created_at` gets a timestamp. All 4 columns are `NOT NULL DEFAULT CURRENT_TIMESTAMP`. |
| 7 | Purchase totals | ✅ Pass | 173.25, 46.00, 35.80 on both databases, and they match `SUM(quantity × price)` per purchase |
| 8 | Git scope | ✅ Pass | Nothing extra is staged. The commits change only `src/prisma/**`, `tsconfig.json`, and `bcryptjs` in the package files. The zod change and `src/app/api/users/route.ts` are not in any commit. |

\* 3 of the users on Railway were created outside the seed. They are left as they are.
\*\* Includes 10 rows from the November seed run, kept as past snapshots.

The writes in checks 6c–6e ran inside transactions that were rolled back, so they left no data behind.

---

## Reply to the reviewer

> Thanks for the review — all 5 points are fixed in e96be36 with a new migration (`20261215110235_review_fixes`). The init migration is unchanged.
>
> 1. **Decimals:** money columns are `Decimal(10,2)` and stock/quantity columns are `Decimal(10,3)`. The seeded totals are still 173.25 / 46.00 / 35.80.
> 2. **Passwords:** the seed hashes them with bcrypt (bcryptjs, cost 12), and `bcrypt.compare` passes for both demo users. The users created earlier by the seed were re-hashed.
> 3. **Status:** it's now `enum PurchaseStatus { PENDING, PURCHASED }`. The status field is actually on `PurchaseListSuggestion`, since `Purchase` doesn't have one, so the enum went there. The migration converts the column in place instead of dropping it, and maps the old `ORDERED` row to `PURCHASED`.
> 4. **Duplicates:** `@@unique([inventoryItemId, date])` on daily_stocks and `@@unique([name, categoryId])` on inventory_items replace the plain indexes. Duplicates now fail with a unique violation (P2002), which the API can turn into a 409. The seed upserts daily stocks on that key so it stays idempotent across days.
> 5. **createdAt:** it's `DateTime @default(now())` on all 4 models. Existing NULLs are backfilled before `NOT NULL` is applied.
>
> I ran the seed 3 times with no new rows after the first run, and I checked the constraints, column types, enum and defaults directly against the DB. Details are in REVIEW_FIXES.md.
