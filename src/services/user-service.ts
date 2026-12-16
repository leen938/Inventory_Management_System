import { userRepository } from "@/repository/user-repository";
import { SafeUser, User } from "@/types/user";


export class UserService {
    static async createUser(data: User): Promise<SafeUser> {
        // Perform any additional business logic here if needed
        const user = await userRepository.createUser(data);
        return user;
    }
}