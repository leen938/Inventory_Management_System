import z from "zod";

// zod validation error -> the "detail" text of a 400 response,
// for example "email: Invalid email address; password: Too small"
export function formatZodError(error: z.ZodError): string {
    return error.issues
        .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
        .join("; ");
}
