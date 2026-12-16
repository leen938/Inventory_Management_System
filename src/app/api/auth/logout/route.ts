import { NextResponse } from "next/server";



//POST /api/auth/logout => proxy.ts already returned 401 if the token is missing or invalid.
//tokens are not stored on the server, so there is nothing to delete: the frontend throws the token away.
export async function POST() {
    return new NextResponse(null, { status: 204 });
}
