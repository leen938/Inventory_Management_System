This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## API spec

The API is described in [`openapi/restaurant-inventory-api.yaml`](openapi/restaurant-inventory-api.yaml)
(OpenAPI 3.0). Change it in the same commit as any change to a route, request or response.

## Environment variables

| Name | Required | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | Signs login tokens. At least 32 characters; the API refuses to start a request without it |
| `TRUST_PROXY` | no | `true` only behind your own reverse proxy (see below) |
| `SEED_PASSWORD` | for `prisma db seed` | Password given to the seeded demo users (at least 8 characters) |

After pulling new code, apply new database migrations with `npx prisma migrate deploy`.

## Lists and pagination

These list endpoints return one page at a time: `GET /api/inventory-items`, `/api/suppliers`,
`/api/daily-stocks`, `/api/purchase-list-suggestions`, `/api/purchases`, `/api/receipts` and
`/api/inventory-items/{item_id}/price-history`.

- `limit` = how many rows (default **100**, at most 500); `offset` = how many to skip (default 0).
- The response is still a plain JSON array. To read everything, ask again with
  `offset` increased by `limit` until fewer than `limit` rows come back.
- `GET /api/categories` and `GET /api/inventory-items/low-stock` are not paginated.

## Login tokens

- `POST /api/auth/login` returns a signed JWT (`access_token`) that is valid for **2 hours**.
  After that the user must log in again.
- Tokens are not stored on the server. `POST /api/auth/logout` answers `204`, but it
  **cannot cancel the token**: the frontend must delete its copy, and any other copy of
  that token (for example one that was stolen) keeps working until it expires.
  The short 2 hour lifetime keeps that window small.
- To cancel every token at once (for example after a leak), change `JWT_SECRET` and
  restart the app. Everyone then has to log in again.

## Login rate limit and `TRUST_PROXY`

Failed logins are limited in two ways (within 15 minutes, blocked for 5 minutes):

- 5 failures for the same email from the same IP address, and
- 20 failures for the same email from any IP addresses.

The IP address is read from the `x-forwarded-for` header **only when `TRUST_PROXY=true`**.
Set it only when the app runs behind your own reverse proxy or host (nginx, Vercel, ...)
that writes that header; the last address in the header (the one your proxy added) is used.
Without it every caller counts as the same address, because anyone can send a fake
`x-forwarded-for` header.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
