import z from "zod";
import { SafeUser } from "@/types/user";

export const loginValidationSchema = z.object({
    email: z.email(),
    password: z.string().min(8),
});

export type Login = z.infer<typeof loginValidationSchema>;

// spec: LoginResponse
export type SafeLogin = {
    access_token: string;
    token_type: string;
    user: SafeUser;
};
