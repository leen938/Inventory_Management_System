import invalidFileException from "@/exceptions/invalid-file-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import uniqueException from "@/exceptions/unique-exceptions";
import { ReceiptService } from "@/services/receipt-service";
import { receiptFileValidationSchema } from "@/types/receipt";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";
import { formatZodError } from "@/lib/zod";



//GET /api/purchases/{purchase_id}/receipt
export async function GET(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]/receipt">) {
    const { purchase_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404
    if (!z.uuid().safeParse(purchase_id).success) {
        return NextResponse.json({ detail: "Purchase not found" }, { status: 404 });
    }

    try {
        const receipt = await ReceiptService.getReceiptForPurchase(purchase_id);

        return NextResponse.json(receipt, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/purchases/{purchase_id}/receipt => upload the receipt (multipart/form-data, field "file")
export async function POST(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]/receipt">) {
    const { purchase_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(purchase_id).success) {
        return NextResponse.json({ detail: "Purchase not found" }, { status: 404 });
    }

    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return NextResponse.json({ detail: "Invalid receipt file: send multipart/form-data with a \"file\" field" }, { status: 400 });
    }

    const parsedFile = receiptFileValidationSchema.safeParse(form.get("file"));
    if (!parsedFile.success) {
        const detail = formatZodError(parsedFile.error);
        return NextResponse.json({ detail: `Invalid receipt file: ${detail}` }, { status: 400 });
    }

    try {
        const receipt = await ReceiptService.uploadReceipt(purchase_id, parsedFile.data);

        return NextResponse.json(receipt, { status: 201 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof uniqueException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        if (err instanceof invalidFileException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
