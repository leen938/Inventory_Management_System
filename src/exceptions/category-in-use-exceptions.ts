class categoryInUseException extends Error {
    constructor(message: string) {
        super(message);
        this.name = "CategoryInUseException";
    }
}

export default categoryInUseException;
