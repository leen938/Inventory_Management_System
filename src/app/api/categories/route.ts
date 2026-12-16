import invalidParentException from "@/exceptions/invalid-parent-exceptions";
import { CategoryService } from "@/services/category-service";
import { categoryValidationSchema } from "@/types/category";
import { NextRequest, NextResponse } from "next/server";



//GET /api/categories => all categories as a plain array
export async function GET() {
    try {
        const categories = await CategoryService.getCategories();

        //response in the spec's format (snake_case)
        const body = categories.map((category) => ({
            id: category.id,
            name: category.name,
            parent_category_id: category.parentId,
            created_at: category.createdAt,
        }));
        return NextResponse.json(body, { status: 200 });
    } catch (err) {
        console.error(err);
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//POST /api/categories => create a category or subcategory
export async function POST(request: NextRequest) {
    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    //validation
    const parsedData = categoryValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const category = await CategoryService.createCategory(parsedData.data);

        return NextResponse.json({
            id: category.id,
            name: category.name,
            parent_category_id: category.parentId,
            created_at: category.createdAt,
        }, { status: 201 });
    } catch (err) {
        console.error(err);
        if (err instanceof invalidParentException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
