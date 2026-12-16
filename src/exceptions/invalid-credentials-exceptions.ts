class invalidCredentialsException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidCredentialsException";
    }
}

export default invalidCredentialsException;
