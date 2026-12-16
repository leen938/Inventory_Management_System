class tooManyAttemptsException extends Error {
    // seconds the client must wait (sent as the Retry-After header)
    retryAfter: number;

    constructor(message: string, retryAfter: number) {
        super(message);
        this.name = "TooManyAttemptsException";
        this.retryAfter = retryAfter;
    }
}

export default tooManyAttemptsException;
