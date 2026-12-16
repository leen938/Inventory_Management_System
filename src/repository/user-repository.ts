import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { UserRole } from "@/app/generated/prisma/client";
import { SafeUser, User } from "@/types/user";
import bcrypt from "bcryptjs";



export class userRepository {
    static async createUser(data: User): Promise<SafeUser> {
        try {


            const user = await prisma.user.create({
                data: {
                    name: data.name,
                    email: data.email,
                    password: await bcrypt.hash(data.password, 12),
                    role: data.role === "manager" ? UserRole.MANAGER : UserRole.STAFF,
                },
            });
            return {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role === UserRole.MANAGER ? "manager" : "staff",
            }
        }


        catch (err: any) {
            if (err.message.includes("Unique constraint failed")) {
                throw new uniqueException("Email is already in use");
            }
            throw new Error("Failed to create user", err);
        }
    }

    // used by login: includes the password hash, so never return this to the client
    static async findUserByEmail(email: string): Promise<(SafeUser & { password: string }) | null> {
        const user = await prisma.user.findUnique({
            where: { email },
        });
        if (!user) {
            return null;
        }
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role === UserRole.MANAGER ? "manager" : "staff",
            password: user.password,
        }
    }
}
