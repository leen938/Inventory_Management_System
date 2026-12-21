import { errorJson, errorResponse, isUuid } from "@/lib/http";
import { formatZodError } from "@/lib/zod";
import { ReceiptService } from "@/services/receipt-service";
import { MAX_RECEIPT_BYTES, receiptFileValidationSchema } from "@/types/receipt";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404
const NOT_FOUND = "Purchase not found";

// room for the multipart wrapping around a file of MAX_RECEIPT_BYTES
const MAX_REQUEST_BYTES = MAX_RECEIPT_BYTES + 64 * 1024;



//GET /api/purchases/{purchase_id}/receipt
export async function GET(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]/receipt">) {
    const { purchase_id } = await ctx.params;
    if (!isUuid(purchase_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        const receipt = await ReceiptService.getReceiptForPurchase(purchase_id);

        return NextResponse.json(receipt, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/purchases/{purchase_id}/receipt => upload the receipt (multipart/form-data, field "file")
//400 = not a JPEG/PNG/PDF up to 10 MB, 409 = the purchase already has one
export async function POST(request: NextRequest, ctx: RouteContext<"/api/purchases/[purchase_id]/receipt">) {
    const { purchase_id } = await ctx.params;
    if (!isUuid(purchase_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    // refuse an oversized upload before reading it into memory
    // (the file size is checked again below, for requests that do not send Content-Length)
    if (Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST_BYTES) {
        return errorJson("Invalid receipt file: the file is larger than 10 MB", 400);
    }

    let form: FormData;
    try {
        form = await request.formData();
    } catch {
        return errorJson("Invalid receipt file: send multipart/form-data with a \"file\" field", 400);
    }

    const parsedFile = receiptFileValidationSchema.safeParse(form.get("file"));
    if (!parsedFile.success) {
        return errorJson(`Invalid receipt file: ${formatZodError(parsedFile.error)}`, 400);
    }

    try {
        const receipt = await ReceiptService.uploadReceipt(purchase_id, parsedFile.data);

        return NextResponse.json(receipt, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
