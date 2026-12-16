import categoryInUseException from "@/exceptions/category-in-use-exceptions";
import invalidParentException from "@/exceptions/invalid-parent-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { CategoryService } from "@/services/category-service";
import { categoryUpdateValidationSchema } from "@/types/category";
import { NextRequest, NextResponse } from "next/server";
import z from "zod";



//GET /api/categories/{category_id} => one category
export async function GET(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const { category_id } = await ctx.params;

    //validation: an id that is not a uuid cannot exist, so 404 (the spec has no 400 here)
    if (!z.uuid().safeParse(category_id).success) {
        return NextResponse.json({ detail: "Category not found" }, { status: 404 });
    }

    try {
        const category = await CategoryService.getCategoryById(category_id);

        return NextResponse.json({
            id: category.id,
            name: category.name,
            parent_category_id: category.parentId,
            created_at: category.createdAt,
        }, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//PATCH /api/categories/{category_id} => change the name and/or the parent
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const { category_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(category_id).success) {
        return NextResponse.json({ detail: "Category not found" }, { status: 404 });
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({ detail: "Request body must be valid JSON" }, { status: 400 });
    }

    const parsedData = categoryUpdateValidationSchema.safeParse(body);
    if (!parsedData.success) {
        const detail = parsedData.error.issues
            .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
            .join("; ");
        return NextResponse.json({ detail }, { status: 400 });
    }

    try {
        const category = await CategoryService.updateCategory(category_id, parsedData.data);

        return NextResponse.json({
            id: category.id,
            name: category.name,
            parent_category_id: category.parentId,
            created_at: category.createdAt,
        }, { status: 200 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof invalidParentException) {
            return NextResponse.json({ detail: err.message }, { status: 400 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}

//DELETE /api/categories/{category_id} => 204 with no body, or 409 if it is still in use
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const { category_id } = await ctx.params;

    //validation
    if (!z.uuid().safeParse(category_id).success) {
        return NextResponse.json({ detail: "Category not found" }, { status: 404 });
    }

    try {
        await CategoryService.deleteCategory(category_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        console.error(err);
        if (err instanceof notFoundException) {
            return NextResponse.json({ detail: err.message }, { status: 404 });
        }
        if (err instanceof categoryInUseException) {
            return NextResponse.json({ detail: err.message }, { status: 409 });
        }
        return NextResponse.json({ detail: "Internal server error" }, { status: 500 });
    }
}
