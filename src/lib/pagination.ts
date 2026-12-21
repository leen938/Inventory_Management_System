import z from "zod";

// List endpoints return one page at a time: ?limit=&offset=
// The response is still a plain array (as in the spec); ask for the next page with offset += limit
// until fewer than limit rows come back.
export const DEFAULT_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = 500;

export const paginationSchema = z.object({
    limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    offset: z.coerce.number().int().min(0).default(0),
});

export type Pagination = z.infer<typeof paginationSchema>;
