import invalidCredentialsException from "@/exceptions/invalid-credentials-exceptions";
import tooManyAttemptsException from "@/exceptions/too-many-attempts-exceptions";
import { authRepository } from "@/repository/auth-repository";
import { userRepository } from "@/repository/user-repository";
import { Login, SafeLogin } from "@/types/auth";
import bcrypt from "bcryptjs";
import { SignJWT } from "jose";

// spec: after 5 failed attempts from the same email + IP within 15 minutes,
// further attempts get 429 for 5 minutes
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 5 * 60 * 1000;
const TOKEN_LIFETIME = "8h";

// compared against when the email does not exist, so unknown emails take
// as long as wrong passwords and the answer never reveals whether an email exists
const UNKNOWN_USER_HASH = bcrypt.hashSync("unknown-user-password", 12);



export class AuthService {
    static async login(data: Login, ip: string): Promise<SafeLogin> {
        const now = Date.now();
        const attempts = await authRepository.getFailedAttempts(data.email, ip, new Date(now - WINDOW_MS));
        if (attempts.count >= MAX_ATTEMPTS && attempts.latest) {
            const waitMs = attempts.latest.getTime() + BLOCK_MS - now;
            if (waitMs > 0) {
                throw new tooManyAttemptsException("Too many login attempts. Try again in 5 minutes.", Math.ceil(waitMs / 1000));
            }
        }

        const user = await userRepository.findUserByEmail(data.email);
        const passwordOk = await bcrypt.compare(data.password, user ? user.password : UNKNOWN_USER_HASH);
        if (!user || !passwordOk) {
            await authRepository.addFailedAttempt(data.email, ip);
            throw new invalidCredentialsException("Invalid email or password");
        }
        await authRepository.clearFailedAttempts(data.email, ip);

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
}
