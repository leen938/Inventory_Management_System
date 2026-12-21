import z from "zod";
import { emailSchema, SafeUser } from "@/types/user";

export const loginValidationSchema = z.object({
    email: emailSchema,
    password: z.string().min(8).max(250),
});

export type Login = z.infer<typeof loginValidationSchema>;

// spec: LoginResponse
export type SafeLogin = {
    access_token: string;
    token_type: string;
    user: SafeUser;
};
