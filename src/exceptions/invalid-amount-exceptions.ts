class invalidAmountException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidAmountException";
    }
}

export default invalidAmountException;
