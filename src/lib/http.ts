import inUseException from "@/exceptions/in-use-exceptions";
import invalidAmountException from "@/exceptions/invalid-amount-exceptions";
import invalidCredentialsException from "@/exceptions/invalid-credentials-exceptions";
import invalidDateException from "@/exceptions/invalid-date-exceptions";
import invalidFileException from "@/exceptions/invalid-file-exceptions";
import invalidParentException from "@/exceptions/invalid-parent-exceptions";
import invalidReferenceException from "@/exceptions/invalid-reference-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import tooManyAttemptsException from "@/exceptions/too-many-attempts-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { formatZodError } from "@/lib/zod";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";

// Shared helpers for route handlers, so every route reads input and answers errors the same way.
// Every error response has the spec's ErrorResponse shape: { "detail": "..." }.

export function errorJson(detail: string, status: number, headers?: HeadersInit): NextResponse {
    return NextResponse.json({ detail }, { status, headers });
}

// either the parsed data, or the 400 response to send back
type Parsed<T> = { data: T; response?: undefined } | { data?: undefined; response: NextResponse };

// JSON body -> validated data (400 when the body is not JSON or does not match the schema)
export async function parseJsonBody<S extends z.ZodType>(request: Request, schema: S): Promise<Parsed<z.output<S>>> {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return { response: errorJson("Request body must be valid JSON", 400) };
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
        return { response: errorJson(formatZodError(parsed.error), 400) };
    }
    return { data: parsed.data };
}

// query string -> validated data (400 when it does not match the schema)
export function parseSearchParams<S extends z.ZodType>(request: NextRequest, schema: S, detailPrefix = ""): Parsed<z.output<S>> {
    const parsed = schema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
        return { response: errorJson(`${detailPrefix}${formatZodError(parsed.error)}`, 400) };
    }
    return { data: parsed.data };
}

// path ids are UUIDs; an id that is not a UUID cannot exist, so routes answer 404 for it
export function isUuid(value: string): boolean {
    return z.uuid().safeParse(value).success;
}

// proxy.ts already answers 403, this is a second check inside the route itself
// (x-user-role is always set by proxy.ts from the verified token; a client-sent one is removed there)
export function requireManager(request: NextRequest): NextResponse | null {
    return request.headers.get("x-user-role") === "manager"
        ? null
        : errorJson("Only managers can perform this action", 403);
}

// our exceptions and the HTTP status each one means, the same for every route
const STATUS_BY_EXCEPTION: [abstract new (...args: never[]) => Error, number][] = [
    [notFoundException, 404],
    [uniqueException, 409],
    [inUseException, 409],
    [invalidParentException, 400],
    [invalidReferenceException, 400],
    [invalidAmountException, 400],
    [invalidDateException, 400],
    [invalidFileException, 400],
    [invalidCredentialsException, 401],
];

// any error thrown by a service -> the response to send. Unknown errors are logged and
// answered with a plain 500, so database or stack details never reach the client.
export function errorResponse(err: unknown): NextResponse {
    if (err instanceof tooManyAttemptsException) {
        return errorJson(err.message, 429, { "Retry-After": String(err.retryAfter) });
    }
    const known = STATUS_BY_EXCEPTION.find(([type]) => err instanceof type);
    if (known) {
        return errorJson((err as Error).message, known[1]);
    }
    console.error(err);
    return errorJson("Internal server error", 500);
}
