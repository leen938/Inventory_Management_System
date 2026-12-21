import { getClientIp } from "@/lib/client-ip";
import { errorResponse, parseJsonBody } from "@/lib/http";
import { AuthService } from "@/services/auth-service";
import { loginValidationSchema } from "@/types/auth";
import { NextRequest, NextResponse } from "next/server";



//POST /api/auth/login => the only route that works without a token (see proxy.ts)
//401 = wrong email or password, 429 = too many failed attempts (Retry-After header)
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, loginValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        // only trusts x-forwarded-for when our own proxy sets it (see lib/client-ip.ts)
        const login = await AuthService.login(body.data, getClientIp(request));

        return NextResponse.json(login, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}
