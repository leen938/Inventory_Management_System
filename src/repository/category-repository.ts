import inUseException from "@/exceptions/in-use-exceptions";
import invalidParentException from "@/exceptions/invalid-parent-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import prisma from "@/lib/db";
import { Category as CategoryRow, Prisma } from "@/app/generated/prisma/client";
import { SafeCategory } from "@/types/category";



export class categoryRepository {
    // not paginated: categories are a small list the client needs whole to build the tree
    static async getCategories(): Promise<SafeCategory[]> {
        const categories = await prisma.category.findMany({
            orderBy: [{ name: "asc" }, { id: "asc" }],
        });
        return categories.map(categoryRepository.toSafeCategory);
    }

    static async getCategoryById(id: string): Promise<SafeCategory | null> {
        const category = await prisma.category.findUnique({
            where: { id },
        });
        return category ? categoryRepository.toSafeCategory(category) : null;
    }

    static async createCategory(data: { name: string; parentId: string | null }): Promise<SafeCategory> {
        try {
            const category = await prisma.category.create({
                data: {
                    name: data.name,
                    parentId: data.parentId,
                },
            });
            return categoryRepository.toSafeCategory(category);
        }
        catch (err) {
            // P2003 = foreign key failed: the parent was deleted after the service checked it
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new invalidParentException("Parent category does not exist");
            }
            throw err;
        }
    }

    // undefined fields are not changed by prisma
    static async updateCategory(id: string, data: { name?: string; parentId?: string | null }): Promise<SafeCategory> {
        try {
            const category = await prisma.category.update({
                where: { id },
                data: {
                    name: data.name,
                    parentId: data.parentId,
                },
            });
            return categoryRepository.toSafeCategory(category);
        }
        catch (err) {
            // P2025 = the category was deleted after the service checked it
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
                throw new notFoundException("Category not found");
            }
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new invalidParentException("Parent category does not exist");
            }
            throw err;
        }
    }

    static async deleteCategory(id: string): Promise<void> {
        try {
            await prisma.$transaction(async (tx) => {
                // lock the row (FOR UPDATE): nobody can add a subcategory or item to it until we are done
                const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM categories WHERE id = ${id} FOR UPDATE`;
                if (rows.length === 0) {
                    throw new notFoundException("Category not found");
                }

                const inventoryItems = await tx.inventoryItem.count({ where: { categoryId: id } });
                if (inventoryItems > 0) {
                    throw new inUseException("Category has inventory items and cannot be deleted");
                }

                // the db would NOT block this one: it sets the subcategories' parentId to NULL
                const subcategories = await tx.category.count({ where: { parentId: id } });
                if (subcategories > 0) {
                    throw new inUseException("Category has subcategories and cannot be deleted");
                }

                await tx.category.delete({ where: { id } });
            });
        }
        catch (err) {
            // P2003 = an inventory item still points at the category
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
                throw new inUseException("Category has inventory items and cannot be deleted");
            }
            throw err;
        }
    }

    // database row -> the spec's Category
    static toSafeCategory(category: CategoryRow): SafeCategory {
        return {
            id: category.id,
            name: category.name,
            parent_category_id: category.parentId,
            created_at: category.createdAt,
        };
    }
}
