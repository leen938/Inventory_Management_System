import { errorResponse, parseJsonBody, parseSearchParams } from "@/lib/http";
import { SupplierService } from "@/services/supplier-service";
import { supplierQueryValidationSchema, supplierValidationSchema } from "@/types/supplier";
import { NextRequest, NextResponse } from "next/server";



//GET /api/suppliers?search=&limit=&offset=
export async function GET(request: NextRequest) {
    const query = parseSearchParams(request, supplierQueryValidationSchema);
    if (query.response) {
        return query.response;
    }

    try {
        const suppliers = await SupplierService.getSuppliers(query.data);

        return NextResponse.json(suppliers, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/suppliers
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, supplierValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const supplier = await SupplierService.createSupplier(body.data);

        return NextResponse.json(supplier, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
