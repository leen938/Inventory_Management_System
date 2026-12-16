class invalidParentException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidParentException";
    }
}

export default invalidParentException;
