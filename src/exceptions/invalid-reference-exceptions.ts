class invalidReferenceException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidReferenceException";
    }
}

export default invalidReferenceException;
