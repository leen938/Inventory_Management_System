import prisma from "@/lib/db";

// rows older than this are never read again by the rate limit, so they are deleted
const KEEP_ATTEMPTS_MS = 24 * 60 * 60 * 1000;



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

    // also removes old rows, so the table cannot grow without limit
    // (uses the attempted_at index; cheap even when nothing is old)
    static async addFailedAttempt(email: string, ip: string): Promise<void> {
        await prisma.$transaction([
            prisma.loginAttempt.deleteMany({ where: { attemptedAt: { lt: new Date(Date.now() - KEEP_ATTEMPTS_MS) } } }),
            prisma.loginAttempt.create({ data: { email, ip } }),
        ]);
    }

    // after a successful login the counter for this email + IP starts again from zero
    // (failures from other addresses still count toward the per-email limit)
    static async clearFailedAttempts(email: string, ip: string): Promise<void> {
        await prisma.loginAttempt.deleteMany({
            where: { email, ip },
        });
    }
}
