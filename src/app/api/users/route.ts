import uniqueException from "@/exceptions/unique-exceptions";
import { UserService } from "@/services/user-service";
import { userValidationSchema } from "@/types/user";
import { NextRequest, NextResponse } from "next/server";


//POST /api/users router(controller) ==> handles request and response validatio/formting/handling errors and responses
//service => handles business logic
//repository => data access layer: everything related to the db and prisma
//manager only: proxy.ts answers 401/403 before this runs


export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
  }



 //validation
 const parsedData = userValidationSchema.safeParse(body)
 if (!parsedData.success) {
  const detail = parsedData.error.issues
    .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
    .join("; ");
  return NextResponse.json({ detail }, { status: 400 })
 }


  try {
    const user = await UserService.createUser(parsedData.data)

    return NextResponse.json(user, { status: 201 });
  } catch (err) {

    console.error(err);
    if (err instanceof uniqueException) {
      return NextResponse.json({ detail: err.message }, { status: 409 });
    }
    return NextResponse.json({ detail: "Internal server error" }, { status: 500 })
  }
}
