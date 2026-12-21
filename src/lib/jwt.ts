// The key that signs and checks login tokens (HS256), shared by auth-service.ts and proxy.ts.
// A short secret can be guessed offline from any token, so at least 32 characters are required.
const MIN_SECRET_LENGTH = 32;

export const JWT_ALGORITHM = "HS256";

export function getJwtKey(): Uint8Array {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
        throw new Error(`JWT_SECRET must be set and at least ${MIN_SECRET_LENGTH} characters long`);
    }
    return new TextEncoder().encode(secret);
}
