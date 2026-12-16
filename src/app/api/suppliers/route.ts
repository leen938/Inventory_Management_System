import { SupplierService } from "@/services/supplier-service";
import { supplierQueryValidationSchema, supplierValidationSchema } from "@/types/supplier";
import { NextRequest, NextResponse } from "next/server";



//GET /api/suppliers?search=
export async function GET(request: NextRequest) {
    //validation
    const parsedQuery = supplierQueryValidationSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsedQuery.success) {
        const detail = parsedQuery.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const suppliers = await SupplierService.getSuppliers(parsedQuery.data);

        return NextResponse.json(suppliers, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/suppliers
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = supplierValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const supplier = await SupplierService.createSupplier(parsedData.data);

        return NextResponse.json(supplier, { status: 201 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
