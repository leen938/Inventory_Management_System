import z from "zod";
import { shortText } from "@/lib/limits";

// emails are stored and compared in lower case, so "Boss@x.com" and "boss@x.com" are one account
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const userValidationSchema = z.object({
    name: shortText(),
    email: emailSchema,
    password: z.string().min(8).max(250),
    role: z.enum(["manager", "staff"]),
});

export type User = z.infer<typeof userValidationSchema>;

export type SafeUser = Omit<User, "password"> & { id: string };
