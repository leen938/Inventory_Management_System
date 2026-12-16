import prisma from "@/lib/db";



// failed logins, counted per email + IP address (table login_attempts)
export class authRepository {
    static async getFailedAttempts(email: string, ip: string, since: Date): Promise<{ count: number; latest: Date | null }> {
        const attempts = await prisma.loginAttempt.findMany({
            where: { email, ip, attemptedAt: { gte: since } },
            orderBy: { attemptedAt: "desc" },
            select: { attemptedAt: true },
        });
        return {
            count: attempts.length,
            latest: attempts.length > 0 ? attempts[0].attemptedAt : null,
        };
    }

    static async addFailedAttempt(email: string, ip: string): Promise<void> {
        await prisma.loginAttempt.create({
            data: { email, ip },
        });
    }

    // after a successful login the counter starts again from zero
    static async clearFailedAttempts(email: string, ip: string): Promise<void> {
        await prisma.loginAttempt.deleteMany({
            where: { email, ip },
        });
    }
}
