import prisma from "@/lib/db";



// failed logins (table login_attempts), counted per email + IP address and per email alone
export class authRepository {
    // ip undefined = every attempt for this email, whatever address it came from
    static async getFailedAttempts(email: string, ip: string | undefined, since: Date): Promise<{ count: number; latest: Date | null }> {
        const result = await prisma.loginAttempt.aggregate({
            where: { email, ip, attemptedAt: { gte: since } },
            _count: { _all: true },
            _max: { attemptedAt: true },
        });
        return {
            count: result._count._all,
            latest: result._max.attemptedAt,
        };
    }

    static async addFailedAttempt(email: string, ip: string): Promise<void> {
        await prisma.loginAttempt.create({
            data: { email, ip },
        });
    }

    // after a successful login the counter for this email + IP starts again from zero
    // (failures from other addresses still count toward the per-email limit)
    static async clearFailedAttempts(email: string, ip: string): Promise<void> {
        await prisma.loginAttempt.deleteMany({
            where: { email, ip },
        });
    }
}
