import { NextRequest } from "next/server";

// The caller's IP address, used by the login rate limit.
//
// x-forwarded-for can be sent by anyone, so it is only read when TRUST_PROXY=true,
// meaning the app runs behind our own reverse proxy / host (nginx, Vercel, ...) that sets it.
// Proxies append the address they saw to the end of the list, so the last entry is the one
// our proxy wrote; anything before it may come from the client and is ignored.
//
// Without TRUST_PROXY every caller counts as "unknown": the per-email limit in
// auth-service.ts still applies, so faking addresses gains nothing.
export function getClientIp(request: NextRequest): string {
    if (process.env.TRUST_PROXY !== "true") {
        return "unknown";
    }
    const forwarded = request.headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean);
    return forwarded?.at(-1) || request.headers.get("x-real-ip")?.trim() || "unknown";
}
