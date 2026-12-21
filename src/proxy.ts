import { getJwtKey, JWT_ALGORITHM } from "@/lib/jwt";
import { jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";



// Runs before every /api route (Next.js proxy).
// 401: no token, or the token is invalid or expired.
// 403: a staff user calls a "Manager only" route (the routes check the role again themselves).
// Otherwise the route gets the caller in the x-user-id and x-user-role headers.
export async function proxy(request: NextRequest) {
    const path = request.nextUrl.pathname;

    // x-user-id and x-user-role must only ever come from this file: drop whatever the client sent,
    // on every route (also the login route), before anything else happens
    const headers = new Headers(request.headers);
    headers.delete("x-user-id");
    headers.delete("x-user-role");

    // the only route that works without a token
    if (path === "/api/auth/login") {
        return NextResponse.next({ request: { headers } });
    }

    // without a (long enough) secret no token can be checked safely
    let key: Uint8Array;
    try {
        key = getJwtKey();
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }

    const authorization = request.headers.get("authorization") ?? "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice("Bearer ".length) : "";
    if (!token) {
        return NextResponse.json({ detail: "Authentication required" }, { status: 401 });
    }

    let userId: string;
    let role: "manager" | "staff";
    try {
        const { payload } = await jwtVerify(token, key, { algorithms: [JWT_ALGORITHM] });
        // a token must name its user and one of the two roles
        if (typeof payload.sub !== "string" || !payload.sub || (payload.role !== "manager" && payload.role !== "staff")) {
            throw new Error("token is missing sub or role");
        }
        userId = payload.sub;
        role = payload.role;
    } catch {
        return NextResponse.json({ detail: "Invalid or expired token" }, { status: 401 });
    }

    // "Manager only" in the spec: every DELETE, the expense report, and creating users
    const managerOnly = request.method === "DELETE"
        || path.startsWith("/api/reports/")
        || (request.method === "POST" && path === "/api/users");
    if (managerOnly && role !== "manager") {
        return NextResponse.json({ detail: "Only managers can perform this action" }, { status: 403 });
    }

    // set from the verified token, so routes can trust these headers
    headers.set("x-user-id", userId);
    headers.set("x-user-role", role);
    return NextResponse.next({ request: { headers } });
}

export const config = {
    matcher: "/api/:path*",
};
