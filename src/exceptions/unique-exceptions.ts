class uniqueException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "UniqueException";
    }
}

export default uniqueException;