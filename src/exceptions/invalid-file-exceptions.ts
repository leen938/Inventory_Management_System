class invalidFileException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "InvalidFileException";
    }
}

export default invalidFileException;
