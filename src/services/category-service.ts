import invalidParentException from "@/exceptions/invalid-parent-exceptions";
import notFoundException from "@/exceptions/not-found-exceptions";
import { categoryRepository } from "@/repository/category-repository";
import { Category, CategoryUpdate, SafeCategory } from "@/types/category";



export class CategoryService {
    static async getCategories(): Promise<SafeCategory[]> {
        const categories = await categoryRepository.getCategories();
        return categories;
    }

    static async getCategoryById(id: string): Promise<SafeCategory> {
        const category = await categoryRepository.getCategoryById(id);
        if (!category) {
            throw new notFoundException("Category not found");
        }
        return category;
    }

    static async createCategory(data: Category): Promise<SafeCategory> {
        const parentId = data.parent_category_id ?? null;
        if (parentId) {
            await CategoryService.checkParent(parentId);
        }
        const category = await categoryRepository.createCategory({ name: data.name, parentId });
        return category;
    }

    static async updateCategory(id: string, data: CategoryUpdate): Promise<SafeCategory> {
        // 404 if the category does not exist
        await CategoryService.getCategoryById(id);

        // parent_category_id: undefined = keep the parent, null = make it a top-level category
        if (data.parent_category_id) {
            await CategoryService.checkParent(data.parent_category_id, id);
        }
        const category = await categoryRepository.updateCategory(id, {
            name: data.name,
            parentId: data.parent_category_id,
        });
        return category;
    }

    static async deleteCategory(id: string): Promise<void> {
        await categoryRepository.deleteCategory(id);
    }

    // the parent must exist; when updating (categoryId given) it must also not be the
    // category itself or one of its subcategories at any level, or we would get a loop.
    // we walk up from the new parent: reaching categoryId on the way means a loop.
    static async checkParent(parentId: string, categoryId?: string): Promise<void> {
        const loopMessage = "A category cannot be its own parent or a child of its own subcategory";

        const visited = new Set<string>();
        let currentId: string | null = parentId;
        while (currentId !== null) {
            if (currentId === categoryId) {
                throw new invalidParentException(loopMessage);
            }
            if (visited.has(currentId)) {
                break; // the data already has a loop, stop walking
            }
            visited.add(currentId);

            const current = await categoryRepository.getCategoryById(currentId);
            if (!current) {
                // only the first step can be missing: it is the parent the client sent
                if (currentId === parentId) {
                    throw new invalidParentException("Parent category does not exist");
                }
                break;
            }
            currentId = current.parent_category_id;
        }
    }
}
