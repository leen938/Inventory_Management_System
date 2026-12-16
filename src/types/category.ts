import z from "zod";

// field names follow the OpenAPI spec (snake_case)
export const categoryValidationSchema = z.object({
    name: z.string().trim().min(3).max(80),
    parent_category_id: z.uuid().nullable().optional(),
});

// PATCH: every field is optional
export const categoryUpdateValidationSchema = categoryValidationSchema.partial();

export type Category = z.infer<typeof categoryValidationSchema>;
export type CategoryUpdate = z.infer<typeof categoryUpdateValidationSchema>;

export type SafeCategory = {
    id: string;
    name: string;
    parentId: string | null;
    createdAt: Date;
};
