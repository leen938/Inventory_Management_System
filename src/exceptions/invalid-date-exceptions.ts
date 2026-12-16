class invalidDateException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidDateException";
    }
}

export default invalidDateException;
