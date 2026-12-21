import { errorJson, errorResponse, isUuid, parseJsonBody, requireManager } from "@/lib/http";
import { CategoryService } from "@/services/category-service";
import { categoryUpdateValidationSchema } from "@/types/category";
import { NextRequest, NextResponse } from "next/server";

// an id that is not a uuid cannot exist, so 404 (the spec has no 400 here)
const NOT_FOUND = "Category not found";



//GET /api/categories/{category_id} => one category
export async function GET(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const { category_id } = await ctx.params;
    if (!isUuid(category_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        const category = await CategoryService.getCategoryById(category_id);

        return NextResponse.json(category, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//PATCH /api/categories/{category_id} => change the name and/or the parent
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const { category_id } = await ctx.params;
    if (!isUuid(category_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    const body = await parseJsonBody(request, categoryUpdateValidationSchema);
    if (body.response) {
        return body.response;
    }

    try {
        const category = await CategoryService.updateCategory(category_id, body.data);

        return NextResponse.json(category, { status: 200 });
    } catch (err) {
        return errorResponse(err);
    }
}

//DELETE /api/categories/{category_id} => manager only; 204 with no body, or 409 if it is still in use
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/categories/[category_id]">) {
    const forbidden = requireManager(request);
    if (forbidden) {
        return forbidden;
    }

    const { category_id } = await ctx.params;
    if (!isUuid(category_id)) {
        return errorJson(NOT_FOUND, 404);
    }

    try {
        await CategoryService.deleteCategory(category_id);

        return new NextResponse(null, { status: 204 });
    } catch (err) {
        return errorResponse(err);
    }
}
