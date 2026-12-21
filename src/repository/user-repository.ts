import uniqueException from "@/exceptions/unique-exceptions";
import prisma from "@/lib/db";
import { Prisma, User as UserRow, UserRole } from "@/app/generated/prisma/client";
import { SafeUser, User } from "@/types/user";
import bcrypt from "bcryptjs";

const BCRYPT_ROUNDS = 12;



export class userRepository {
    // email arrives in lower case (see types/user.ts)
    static async createUser(data: User): Promise<SafeUser> {
        // accounts created before emails were lower-cased may differ only in case
        if (await userRepository.findUserByEmail(data.email)) {
            throw new uniqueException("Email is already in use");
        }
        try {
            const user = await prisma.user.create({
                data: {
                    name: data.name,
                    email: data.email,
                    password: await bcrypt.hash(data.password, BCRYPT_ROUNDS),
                    role: data.role === "manager" ? UserRole.MANAGER : UserRole.STAFF,
                },
            });
            return userRepository.toSafeUser(user);
        }
        catch (err) {
            // P2002 = the same email was created at the same moment
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
                throw new uniqueException("Email is already in use");
            }
            throw err;
        }
    }

    // used by login: includes the password hash, so never return this to the client.
    // Case-insensitive, so accounts saved before emails were lower-cased can still log in.
    static async findUserByEmail(email: string): Promise<(SafeUser & { password: string }) | null> {
        const user = await prisma.user.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
            orderBy: { createdAt: "asc" },
        });
        return user ? { ...userRepository.toSafeUser(user), password: user.password } : null;
    }

    static toSafeUser(user: UserRow): SafeUser {
        return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role === UserRole.MANAGER ? "manager" : "staff",
        };
    }
}
