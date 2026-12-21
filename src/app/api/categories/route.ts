import { errorResponse, parseJsonBody } from "@/lib/http";
import { CategoryService } from "@/services/category-service";
import { categoryValidationSchema } from "@/types/category";
import { NextRequest, NextResponse } from "next/server";



//GET /api/categories => all categories as a plain array
export async function GET() {
    try {
        const categories = await CategoryService.getCategories();

        return NextResponse.json(categories, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//POST /api/categories => create a category or subcategory
export async function POST(request: NextRequest) {
    const body = await parseJsonBody(request, categoryValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const category = await CategoryService.createCategory(body.data);

        return NextResponse.json(category, { status: 201 });
    } catch (err) {
        return errorResponse(err);
    }
}
