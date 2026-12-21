import invalidCredentialsException from "@/exceptions/invalid-credentials-exceptions";
import tooManyAttemptsException from "@/exceptions/too-many-attempts-exceptions";
import { authRepository } from "@/repository/auth-repository";
import { userRepository } from "@/repository/user-repository";
import { Login, SafeLogin } from "@/types/auth";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

// spec: after 5 failed attempts from the same email + IP within 15 minutes,
// further attempts get 429 for 5 minutes.
// On top of that, an email is blocked after 20 failures from any addresses, so an attacker
// who changes IP address on every try still cannot guess a password without limit.
const MAX_ATTEMPTS_PER_EMAIL_AND_IP = 5;
const MAX_ATTEMPTS_PER_EMAIL = 20;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 5 * 60 * 1000;

// Tokens are not stored on the server, so logout cannot cancel one: it keeps working
// until it expires. A short lifetime keeps that window small (see README "Login tokens").
const TOKEN_LIFETIME = "1h";

// compared against when the email does not exist, so unknown emails take
// as long as wrong passwords and the answer never reveals whether an email exists
const UNKNOWN_USER_HASH = bcrypt.hashSync("unknown-user-password", 12);



export class AuthService {
    static async login(data: Login, ip: string): Promise<SafeLogin> {
        // counted in lower case, so "Boss@x.com" and "boss@x.com" share one counter
        const emailKey = data.email.toLowerCase();
        const now = Date.now();
        const since = new Date(now - WINDOW_MS);
        const [byEmailAndIp, byEmail] = await Promise.all([
            authRepository.getFailedAttempts(emailKey, ip, since),
            authRepository.getFailedAttempts(emailKey, undefined, since),
        ]);
        const waitMs = Math.max(
            AuthService.blockedForMs(byEmailAndIp, MAX_ATTEMPTS_PER_EMAIL_AND_IP, now),
            AuthService.blockedForMs(byEmail, MAX_ATTEMPTS_PER_EMAIL, now),
        );
        if (waitMs > 0) {
            throw new tooManyAttemptsException("Too many login attempts. Try again in 5 minutes.", Math.ceil(waitMs / 1000));
        }

        const user = await userRepository.findUserByEmail(data.email);
        const passwordOk = await bcrypt.compare(data.password, user ? user.password : UNKNOWN_USER_HASH);
        if (!user || !passwordOk) {
            await authRepository.addFailedAttempt(emailKey, ip);
            throw new invalidCredentialsException("Invalid email or password");
        }
        await authRepository.clearFailedAttempts(emailKey, ip);

        // without a secret every token would be signed with the text "undefined"
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not set");
        }

        // the token carries the user id (sub) and role; proxy.ts checks it on every request
        const accessToken = await new SignJWT({ role: user.role })
            .setProtectedHeader({ alg: "HS256" })
            .setSubject(user.id)
            .setIssuedAt()
            .setExpirationTime(TOKEN_LIFETIME)
            .sign(new TextEncoder().encode(process.env.JWT_SECRET));

        return {
            access_token: accessToken,
            token_type: "bearer",
            user: { id: user.id, name: user.name, email: user.email, role: user.role },
        };
    }

    // milliseconds left in the block, or 0 when this counter is not over its limit
    static blockedForMs(attempts: { count: number; latest: Date | null }, max: number, now: number): number {
        if (attempts.count < max || !attempts.latest) {
            return 0;
        }
        return Math.max(0, attempts.latest.getTime() + BLOCK_MS - now);
    }
}
