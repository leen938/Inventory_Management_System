import invalidCredentialsException from "@/exceptions/invalid-credentials-exceptions";
import tooManyAttemptsException from "@/exceptions/too-many-attempts-exceptions";
import { getClientIp } from "@/lib/client-ip";
import { AuthService } from "@/services/auth-service";
import { loginValidationSchema } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";
import { formatZodError } from "@/lib/zod";



//POST /api/auth/login => the only route that works without a token (see proxy.ts)
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = loginValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = formatZodError(parsedData.error);
        return NextResponse.json({ detail }, { status: 400 });
    }

    // only trusts x-forwarded-for when our own proxy sets it (see lib/client-ip.ts)
    const ip = getClientIp(request);

    try {
        const login = await AuthService.login(parsedData.data, ip);

        return NextResponse.json(login, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof invalidCredentialsException) {
            return NextResponse.json({ detail: err.message }, { status: 401 });
        }
        if (err instanceof tooManyAttemptsException) {
            return NextResponse.json({ detail: err.message }, { status: 429, headers: { "Retry-After": String(err.retryAfter) } });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
