class inUseException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InUseException";
    }
}

export default inUseException;
