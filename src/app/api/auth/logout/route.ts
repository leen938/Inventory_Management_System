import { NextResponse } from "next/server";



//POST /api/auth/logout => proxy.ts already returned 401 if the token is missing or invalid.
//Tokens are not stored on the server, so logout cannot cancel one: the frontend must throw it away,
//and a copy of the token keeps working until it expires (2 hours, see auth-service.ts and README "Login tokens").
export async function POST() {
    return new NextResponse(null, { status: 204 });
}
