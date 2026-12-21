import { errorResponse, parseJsonBody, requireManager } from "@/lib/http";
import { UserService } from "@/services/user-service";
import { userValidationSchema } from "@/types/user";
import { NextRequest, NextResponse } from "next/server";



// Layers used by every route:
// route (this file) => reads and validates the request, turns results and errors into responses
// service           => business rules
// repository        => database access (Prisma)

//POST /api/users => manager only (proxy.ts, checked again here); 409 when the email is taken
export async function POST(request: NextRequest) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const body = await parseJsonBody(request, userValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const user = await UserService.createUser(body.data);

        return NextResponse.json(user, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
